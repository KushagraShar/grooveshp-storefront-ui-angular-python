import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, effect, inject, input, signal } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { FORM, FORM_FIELD, FORM_INPUT_ID } from '../core/form-field';
import type { FormFieldContext } from '../core/form-field';
import { UiLabel } from '../core/label';
import { uniqueId } from '../core/overlay/dom';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/form-field';

/** A label, a control and what is to be said about it: a hint, a description, a help text or, in its place, an error. */
@Component({
  selector: 'ui-form-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiLabel],
  providers: [
    { provide: FORM_FIELD, useExisting: UiFormField },
    { provide: FORM_INPUT_ID, useFactory: () => inject(UiFormField).inputId },
  ],
  host: { 'data-host': '' },
  templateUrl: './form-field.html',
})
export class UiFormField implements FormFieldContext {
  private readonly form = inject(FORM, { optional: true });

  /** The path of the field in the form's state, by which it finds its errors. */
  readonly name = input<string>();
  /** The names of further errors that belong here, such as those of a list's entries. */
  readonly errorPattern = input<RegExp>();
  readonly label = input<string>();
  readonly description = input<string>();
  readonly help = input<string>();
  readonly hint = input<string>();
  /** Goes before the form's error. `true` marks the field without a text, `false` never shows one. */
  readonly ownError = input<string | boolean | undefined>(undefined, { alias: 'error' });
  /** The size of the control too, unless it has its own. */
  readonly size = input<string>();
  readonly required = input<boolean>();
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  readonly ariaId = uniqueId('field');
  readonly inputId = signal<string | undefined>(this.ariaId);
  readonly labelId = computed(() => (this.hasLabel() ? `${this.ariaId}-label` : undefined));
  readonly error = computed(() => this.ownError() || this.formError());
  protected readonly errorText = computed(() => {
    const error = this.error();
    return typeof error === 'string' ? error : undefined;
  });
  protected readonly hasLabel = computed(() => !!this.label() || !!this.slots()['label']);
  private readonly formError = computed(() => {
    const name = this.name();
    const pattern = this.errorPattern();
    return this.form?.errors().find(error => error.name === name || (pattern && error.name?.match(pattern)))?.message;
  });

  protected readonly styles = componentTheme('formField', theme, () => ({
    size: this.size(),
    required: this.required(),
    orientation: this.orientation(),
  }));

  constructor() {
    effect(() => {
      const name = this.name();
      if (name) this.form?.registerInput(name, { id: this.inputId(), pattern: this.errorPattern() });
    });
  }
}
