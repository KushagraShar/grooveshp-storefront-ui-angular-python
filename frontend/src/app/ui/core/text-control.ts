import { Directive, computed, contentChildren, input, model, output } from '@angular/core';
import type { ElementRef, Signal } from '@angular/core';
import { onDestroy, onMounted } from '@core/lifecycle';
import type { RootAttrs } from './attrs';
import { useComponentIcons } from './component-icons';
import { useFieldGroup } from './field-group';
import { useFormField } from './form-field';
import { UiSlot, slotMap } from './slot';
import type { SlotMap } from './slot';
import { orDefault } from './theme';
import type { UiOverrides } from './theme';
import type { ClassValue } from './tv';

/** What is done to a typed text before it becomes the model's value. */
export interface ModelModifiers {
  trim?: boolean;
  /** A number, where the text begins with one. */
  number?: boolean;
  /** Takes the text once it is done with (`change`), not as it is typed. */
  lazy?: boolean;
  /** An empty text is `null`. */
  nullable?: boolean;
  /** An empty text is `undefined`. */
  optional?: boolean;
}

function toModel(text: string, { trim, number, nullable, optional }: ModelModifiers): unknown {
  let value: unknown = trim ? text.trim() : text;
  if (number) {
    const parsed = Number.parseFloat(String(value));
    if (!Number.isNaN(parsed)) value = parsed;
  }
  if (value === '' && nullable) return null;
  if (value === '' && optional) return undefined;
  return value;
}

/** What `UiInput` and `UiTextarea` have in common: a text that is typed, with an icon or something else at either end. */
@Directive()
export abstract class UiTextControl<T> {
  readonly id = input<string>();
  readonly name = input<string>();
  readonly placeholder = input<string>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  /** Keeps its size of text on every screen; otherwise it is larger on a phone, whose browser zooms in on smaller text. */
  readonly fixed = input<boolean>();
  readonly required = input<boolean>();
  readonly autofocus = input<boolean>();
  readonly autofocusDelay = input(0, { transform: orDefault(0) });
  readonly disabled = input<boolean>();
  readonly modelValue = model<T>(undefined as T);
  readonly modelModifiers = input<ModelModifiers>();
  readonly icon = input<string>();
  readonly leading = input<boolean>();
  readonly leadingIcon = input<string>();
  readonly trailing = input<boolean>();
  readonly trailingIcon = input<string>();
  readonly loading = input<boolean>();
  readonly loadingIcon = input<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the control itself, not for the box around it; but for `data-slot`. */
  readonly rootAttrs = input<RootAttrs>();

  readonly blurred = output<FocusEvent>();
  readonly changed = output<Event>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected abstract readonly control: Signal<ElementRef<HTMLInputElement | HTMLTextAreaElement> | undefined>;

  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }), { deferInputValidation: true });
  private readonly fieldGroup = useFieldGroup();
  private readonly icons = useComponentIcons(() => ({
    icon: this.icon(),
    leading: this.leading(),
    leadingIcon: this.leadingIcon(),
    trailing: this.trailing(),
    trailingIcon: this.trailingIcon(),
    loading: this.loading(),
    loadingIcon: this.loadingIcon(),
  }));
  protected readonly startIcon = this.icons.startIcon;
  protected readonly endIcon = this.icons.endIcon;

  /** The variants of the theme that both have. */
  protected readonly variants = computed(() => ({
    color: this.field.color(),
    variant: this.variant(),
    size: this.size() ?? this.fieldGroup.size() ?? this.field.size(),
    loading: this.loading(),
    highlight: this.field.highlight(),
    fixed: this.fixed(),
    leading: this.icons.isLeading() || !!this.slots()['leading'],
    trailing: this.icons.isTrailing() || !!this.slots()['trailing'],
    fieldGroup: this.fieldGroup.orientation(),
  }));
  protected readonly rootSlot = computed(() => this.rootAttrs()?.['data-slot'] ?? 'root');
  protected readonly controlAttrs = computed(() => {
    const { 'data-slot': _onRoot, ...attrs } = this.rootAttrs() ?? {};
    return { ...attrs, ...this.field.ariaAttrs() };
  });

  constructor() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    onMounted(() => {
      if (this.autofocus()) timer = setTimeout(() => this.control()?.nativeElement.focus(), this.autofocusDelay());
    });
    onDestroy(() => clearTimeout(timer));
  }

  protected modifiers(): ModelModifiers {
    return this.modelModifiers() ?? {};
  }

  protected onInput(event: Event): void {
    if (!this.modifiers().lazy) this.take((event.target as HTMLInputElement).value);
  }

  protected onChange(event: Event): void {
    const control = event.target as HTMLInputElement;
    const { lazy, trim } = this.modifiers();
    if (lazy) this.take(control.value);
    if (trim) control.value = control.value.trim();
    this.field.emitFormChange();
    this.changed.emit(event);
  }

  protected onBlur(event: FocusEvent): void {
    this.field.emitFormBlur();
    this.blurred.emit(event);
  }

  private take(text: string): void {
    this.modelValue.set(toModel(text, this.modifiers()) as T);
    this.field.emitFormInput();
  }
}
