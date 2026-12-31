import { InjectionToken, computed, effect, inject } from '@angular/core';
import type { Signal, ValueProvider, WritableSignal } from '@angular/core';

/** One thing wrong in a form: in the field `name` (a dotted path into the state), or in the form as a whole. */
export interface FormError {
  name?: string;
  message: string;
}

/** An error with the id of the input it is about, when the form knows that input. */
export interface FormErrorWithId extends FormError {
  id?: string;
}

/** What a control tells the form that happened to its field. */
export interface FormInputEvent {
  type: 'blur' | 'change' | 'focus' | 'input';
  name: string;
  /** Checks the field while it is typed in for the first time, not only once it was left before. */
  eager?: boolean;
}

/** The input a field's errors point at. `pattern` matches the names of further errors that the field shows. */
export interface FormInput {
  id?: string;
  pattern?: RegExp;
}

/** What fields and controls ask of the `UiForm` around them. */
export interface FormContext {
  readonly errors: Signal<readonly FormErrorWithId[]>;
  /** The inputs that registered, by the name of their field. */
  readonly inputs: Signal<Readonly<Record<string, FormInput>>>;
  readonly loading: Signal<boolean>;
  readonly disabled: Signal<boolean>;
  registerInput(name: string, input: FormInput): void;
  emit(event: FormInputEvent): void;
}

export const FORM = new InjectionToken<FormContext>('ui form');

/** What a control learns from the `UiFormField` around it. */
export interface FormFieldContext {
  /** Prefix of the ids of the field's texts: `<ariaId>-error`, `<ariaId>-hint`... */
  readonly ariaId: string;
  readonly labelId: Signal<string | undefined>;
  readonly name: Signal<string | undefined>;
  readonly size: Signal<string | undefined>;
  readonly error: Signal<string | boolean | undefined>;
  readonly hint: Signal<string | undefined>;
  readonly description: Signal<string | undefined>;
  readonly help: Signal<string | undefined>;
}

export const FORM_FIELD = new InjectionToken<FormFieldContext | null>('ui form field');

/** The id the field's label points at: its control takes it, or puts its own in its place. `null` hides it from a second control. */
export const FORM_INPUT_ID = new InjectionToken<WritableSignal<string | undefined> | null>('ui form input id');

/** For the `providers` of a control: what it contains is not the control of the field. */
export const hiddenFormField: ValueProvider = { provide: FORM_FIELD, useValue: null };

/** Whether the focus stays in a control made of several elements, going from one of them to another. */
export function staysWithin({ currentTarget, relatedTarget }: FocusEvent): boolean {
  return relatedTarget !== null && (currentTarget as HTMLElement).contains(relatedTarget as Node);
}

/** The inputs of a control that go before what its field says. */
export interface FormControlInputs {
  id?: string;
  name?: string;
  size?: string;
  color?: string;
  disabled?: boolean;
}

export interface FormFieldOptions {
  /** `false` for a control made of several (radios): the field's label then points at none of them. */
  bind?: boolean;
  /** For a control that is typed in: its field is not checked before it was left once. */
  deferInputValidation?: boolean;
}

const DESCRIBING_TEXTS = ['error', 'hint', 'description', 'help'] as const;

/**
 * Makes a component the control of the form field around it: its name, id, size and error state come from there unless
 * `own` has them, and what is typed in it reaches the form. Outside a field it is `own` alone.
 */
export function useFormField(own: () => FormControlInputs = () => ({}), options: FormFieldOptions = {}) {
  const outside = { optional: true, skipSelf: true } as const;
  const form = inject(FORM, outside);
  const field = inject(FORM_FIELD, outside);
  const inputId = field && inject(FORM_INPUT_ID, outside);

  if (inputId && options.bind === false) inputId.set(undefined);
  else if (inputId) {
    effect(() => {
      const { id } = own();
      if (id) inputId.set(id);
    });
  }

  const emit = (type: FormInputEvent['type'], eager?: boolean) => {
    const name = field?.name();
    if (form && name) form.emit({ type, name, eager });
  };

  return {
    id: computed(() => own().id ?? inputId?.()),
    labelId: computed(() => field?.labelId()),
    name: computed(() => own().name ?? field?.name()),
    size: computed(() => own().size ?? field?.size()),
    color: computed(() => (field?.error() ? 'error' : own().color)),
    /** Whether the control is ringed in its colour without having the focus: its field has an error. */
    highlight: computed(() => !!field?.error()),
    disabled: computed(() => form?.disabled() || own().disabled || false),
    /** Ties the control to its field's error, hint, description and help. */
    ariaAttrs: computed<Readonly<Record<string, unknown>>>(() => {
      if (!field) return {};
      const texts = DESCRIBING_TEXTS.filter(text => field[text]()).map(text => `${field.ariaId}-${text}`);
      return { 'aria-invalid': !!field.error(), ...(texts.length && { 'aria-describedby': texts.join(' ') }) };
    }),
    emitFormBlur: () => emit('blur'),
    emitFormFocus: () => emit('focus'),
    emitFormChange: () => emit('change'),
    emitFormInput: () => emit('input', !options.deferInputValidation),
  };
}
