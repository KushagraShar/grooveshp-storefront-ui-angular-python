import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, DestroyRef, ElementRef, ErrorHandler, computed, effect, inject, input, output, signal, untracked, viewChild,
} from '@angular/core';
import { useAfterPress } from '../core/after-press';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { FORM } from '../core/form-field';
import type { FormContext, FormError, FormErrorWithId, FormInput, FormInputEvent } from '../core/form-field';
import { uniqueId } from '../core/overlay/dom';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/form';
import { FormValidationException, checkSchema, isAbout, pathWithin, valueAt, withValueAt } from './form-validation';
import type { Checked, FormErrorEvent, FormOutput, FormSchema, FormSubmitEvent } from './form-validation';

export interface FormValidateOptions {
  /** Checks these fields alone, and leaves the errors of the others as they are. */
  name?: string | readonly string[];
  /** Answers `false` for a form that is not valid, instead of throwing a {@link FormValidationException}. */
  silent?: boolean;
}

/**
 * A form that checks its `state` with a zod `schema`, a `validate` function or both, and shows each error in the
 * `UiFormField` of that name.
 *
 * The shop has one rule for when a form tells what is wrong: at the press of its button and, from then on, as it is typed.
 * Never as a field is left: a press on the button leaves the field, and the line that came or went would move the button
 * away under the finger, so the browser would send no press. Whoever finds the first error starts it: a press, a step's
 * own check, or the server. A number field gives its number only when it is left, so what a field says while a press is on
 * is checked once it is let go of. `validateOn` puts another rule in its place.
 *
 * While a valid form is handled its controls are disabled (`loadingAuto`). An output cannot be waited for, so a handler
 * that takes time is given as `[handleSubmit]`:
 *
 * ```html
 * <ui-form [schema]="schema" [state]="state" [handleSubmit]="save">
 *   <ui-form-field name="email" label="Email"><ui-input [(modelValue)]="state.email" /></ui-form-field>
 *   <ui-button type="submit" loadingAuto label="Save" />
 * </ui-form>
 * ```
 */
@Component({
  selector: 'ui-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs],
  providers: [{ provide: FORM, useExisting: UiForm }],
  host: { 'data-host': '' },
  template: `
    <ng-template #content><ng-content /></ng-template>
    @if (outer()) {
      <div #root [id]="formId()" [class]="classes()" [uiAttrs]="rootAttrs()"><ng-container [ngTemplateOutlet]="content" /></div>
    } @else {
      <form #root method="post" [id]="formId()" [attr.name]="name()" [class]="classes()" [uiAttrs]="rootAttrs()" (submit)="submit($event)">
        <ng-container [ngTemplateOutlet]="content" />
      </form>
    }
  `,
})
export class UiForm<Schema extends FormSchema | undefined = FormSchema | undefined, State = unknown> implements FormContext {
  private readonly errorHandler = inject(ErrorHandler);
  private readonly destroyRef = inject(DestroyRef);
  private readonly around: UiForm<FormSchema | undefined, unknown> | null = inject(UiForm, { optional: true, skipSelf: true });
  private readonly ownId = uniqueId('form');

  readonly id = input<string | number>();
  readonly name = input<string>();
  readonly schema = input<Schema>();
  /** What the fields write to: a `reactiveState()`, or any object the schema can read. */
  readonly state = input<State>();
  /** Finds errors a schema cannot. */
  readonly validateState = input<((state: State) => FormError[] | Promise<FormError[]>) | undefined>(undefined, { alias: 'validate' });
  readonly validateOn = input<readonly FormInputEvent['type'][]>();
  /** Makes this form a part of the one around it: its `name` is the path of its state there. */
  readonly nested = input<boolean>();
  readonly isDisabled = input<boolean | undefined>(false, { alias: 'disabled' });
  readonly loadingAuto = input(true, { transform: orDefault(true) });
  /** Handles the valid form. The form is loading until the promise it returns settles. */
  readonly handleSubmit = input<(event: FormSubmitEvent<FormOutput<Schema, State>>) => unknown>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  /** The form is valid: `data` is what its schema made of the state. */
  readonly submitted = output<FormSubmitEvent<FormOutput<Schema, State>>>();
  /** The form was sent and is not valid. */
  readonly errored = output<FormErrorEvent>();

  private readonly root = viewChild<ElementRef<HTMLElement>>('root');
  /** The element drawn. */
  readonly element = computed(() => this.root()?.nativeElement);

  readonly formId = computed(() => String(this.id() ?? this.ownId));
  protected readonly outer = computed((): UiForm<FormSchema | undefined, unknown> | null => (this.nested() ? this.around : null));
  private readonly data = computed((): State => {
    const outer = this.outer();
    const name = this.name();
    if (!outer) return this.state() as State;
    return (name ? valueAt(outer.data(), name) : outer.data()) as State;
  });

  private readonly styles = componentTheme('form', theme);
  protected readonly classes = computed(() => this.styles().base({ class: [this.ui()?.['base'], this.rootClass()] }));

  private readonly ownErrors = signal<readonly FormErrorWithId[]>([]);
  private readonly nestedForms = signal<readonly UiForm<FormSchema | undefined, unknown>[]>([]);
  /** What is wrong, in this form and in those nested in it. */
  readonly errors = computed<readonly FormErrorWithId[]>(() => [...this.ownErrors(), ...this.nestedForms().flatMap(form => form.errorsForOuter())]);
  private readonly registered = signal<Readonly<Record<string, FormInput>>>({});
  readonly inputs = this.registered.asReadonly();
  private readonly sending = signal(false);
  readonly loading = this.sending.asReadonly();
  readonly disabled = computed(() => this.isDisabled() || this.sending());

  private readonly press = useAfterPress();
  /** Whether the form has told of an error yet. */
  private told = false;
  /** The fields that said something while a press is on. */
  private readonly held = new Set<string>();
  private readonly leftFields = new Set<string>();
  // The answer of an asynchronous check counts only while no later one of its field, or of the whole form, was started.
  private wholeChecks = 0;
  private readonly fieldChecks = new Map<string, number>();

  constructor() {
    effect((onCleanup) => {
      const siblings = this.outer()?.nestedForms;
      const self = this as unknown as UiForm<FormSchema | undefined, unknown>;
      siblings?.update(forms => [...forms, self]);
      onCleanup(() => siblings?.update(forms => forms.filter(form => form !== self)));
    });
  }

  registerInput(name: string, field: FormInput): void {
    this.registered.update(inputs => ({ ...inputs, [name]: field }));
  }

  /** What a control says that happened in the field `name`. */
  emit({ type, name, eager }: FormInputEvent): void {
    if (type === 'blur') this.leftFields.add(name);
    const validateOn = this.validateOn();
    if (validateOn) {
      if (!validateOn.includes(type) || (type === 'input' && !eager && !this.leftFields.has(name))) return;
    }
    else {
      if (!this.told || (type !== 'input' && type !== 'change')) return;
      if (this.press.pressing()) return this.hold(name);
    }
    if (!this.sending()) void this.checkField(name);
  }

  /**
   * Checks the state and shows what is wrong. Answers what the schema made of the state.
   * @throws {FormValidationException} when the form is not valid, unless `silent`.
   */
  async validate({ name, silent = false }: FormValidateOptions = {}): Promise<FormOutput<Schema, State> | false> {
    const names = name === undefined ? undefined : [name].flat();
    if (!names) this.wholeChecks++;
    const { errors, output } = await this.check();
    const failed = this.show(errors, names);
    if (!failed.length) return output;
    if (silent) return false;
    throw new FormValidationException(failed);
  }

  /** Shows errors found elsewhere, such as the server's, in place of all, or of those about `name`. Drops one of a field the form lacks. */
  setErrors(errors: readonly FormError[], name?: string | RegExp): void {
    const kept = name ? this.ownErrors().filter(error => !isAbout(error, name)) : [];
    const own = errors.filter(error => !error.name || error.name in this.inputs());
    this.put([...kept, ...own]);
    for (const form of this.nestedForms()) form.receiveErrors(errors, name);
  }

  getErrors(name?: string | RegExp): readonly FormErrorWithId[] {
    return name ? this.errors().filter(error => isAbout(error, name)) : this.errors();
  }

  protected async submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.sending.set(this.loadingAuto());
    try {
      this.wholeChecks++;
      const { errors, output } = await this.checkWithNested();
      this.show(errors);
      if (this.destroyRef.destroyed) return;
      const failed = this.errors();
      if (failed.length) return this.errored.emit(Object.assign(event, { errors: [...failed] }));
      const valid = Object.assign(event, { data: output });
      this.submitted.emit(valid);
      await this.handleSubmit()?.(valid);
    }
    catch (error) {
      this.errorHandler.handleError(error);
    }
    finally {
      this.sending.set(false);
    }
  }

  private hold(name: string): void {
    this.held.add(name);
    if (this.held.size > 1) return;
    this.press.afterPress(() => {
      const names = [...this.held];
      this.held.clear();
      void this.validate({ name: names, silent: true });
    });
  }

  private async checkField(name: string): Promise<void> {
    const wholeChecks = this.wholeChecks;
    const run = (this.fieldChecks.get(name) ?? 0) + 1;
    this.fieldChecks.set(name, run);
    const { errors } = await this.check();
    if (this.fieldChecks.get(name) === run && this.wholeChecks === wholeChecks) this.show(errors, [name]);
  }

  /** Looks for errors, without showing them. Nothing it reads is tracked. */
  private check(): Promise<Checked<FormOutput<Schema, State>>> {
    return untracked(async () => {
      const state = this.data();
      const schema = this.schema();
      const own = await this.validateState()?.(state) ?? [];
      const { errors, output } = schema ? await checkSchema(schema, state) : { errors: [], output: state };
      return { errors: [...own, ...errors], output: output as FormOutput<Schema, State> };
    });
  }

  /** Also shows the errors of the forms nested in this one, and puts what they hand over in the output. */
  private async checkWithNested(): Promise<Checked<FormOutput<Schema, State>>> {
    const nested = await Promise.all(this.nestedForms().map(async (form) => {
      const { errors, output } = await form.checkWithNested();
      form.show(errors);
      return { name: form.name(), output: output as object };
    }));
    const { errors, output } = await this.check();
    const whole = nested.reduce((data, { name, output: part }) => (name ? withValueAt(data, name, part) : { ...data, ...part }), output);
    return { errors, output: whole };
  }

  /** Takes the part of the outer form's errors that is about this one. */
  private receiveErrors(errors: readonly FormError[], target?: string | RegExp): void {
    const inHere = (path: string) => pathWithin(this.name(), path);
    const ownTarget = typeof target === 'string' ? inHere(target) : target;
    if (target && !ownTarget) return;
    this.setErrors(errors.flatMap((error) => {
      const name = error.name && inHere(error.name);
      return name ? [{ ...error, name }] : [];
    }), ownTarget);
  }

  /** Its errors, named as the form around it does. */
  private errorsForOuter(): FormErrorWithId[] {
    const prefix = this.name();
    return this.errors().map(error => (prefix && error.name ? { ...error, name: `${prefix}.${error.name}` } : error));
  }

  /** Shows errors in place of all, or of those that belong to the fields `names`. Answers what it shows new. */
  private show(errors: readonly FormErrorWithId[], names?: readonly string[]): readonly FormErrorWithId[] {
    if (!names) {
      this.put(errors);
      return errors;
    }
    const targets = names.flatMap(name => [name, untracked(this.inputs)[name]?.pattern ?? []].flat());
    const concerned = (error: FormError) => targets.some(target => isAbout(error, target));
    const failed = errors.filter(concerned);
    this.put([...untracked(this.ownErrors).filter(error => !concerned(error)), ...failed]);
    return failed;
  }

  private put(errors: readonly FormErrorWithId[]): void {
    const inputs = untracked(this.inputs);
    if (errors.length) this.told = true;
    this.ownErrors.set(errors.map(error => ({ ...error, id: error.id ?? (error.name ? inputs[error.name]?.id : undefined) })));
  }
}
