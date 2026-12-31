import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output } from '@angular/core';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '../button/button';
import type { ButtonOptions } from '../button/button';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { useLocale } from '../core/locale';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiFormField } from '../form-field/form-field';
import { UiForm } from '../form/form';
import type { FormOutput, FormSchema, FormSubmitEvent } from '../form/form-validation';
import { UiInput } from '../input/input';
import theme from '../theme/auth-form';

type AuthState = Record<string, unknown>;

/** A text field of the form: what is asked, and how. */
export interface AuthFormField {
  name: string;
  /** The type of its input: `email`, `tel`... */
  type?: string;
  label?: string;
  placeholder?: string;
  description?: string;
  hint?: string;
  help?: string;
  size?: string;
  required?: boolean;
  autocomplete?: string;
}

/**
 * A form to sign in or up with, drawn from a list of its fields. It holds what is typed itself, in `state`. The slot
 * `validation` stands before its button, and `footer` after the form.
 */
@Component({
  selector: 'ui-auth-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiForm, UiFormField, UiInput],
  host: { 'data-host': '' },
  templateUrl: './auth-form.html',
})
export class UiAuthForm<Schema extends FormSchema | undefined = undefined> {
  protected readonly Button = UiButton;

  readonly schema = input<Schema>();
  readonly fields = input<readonly AuthFormField[]>();
  /** The props of its button. */
  readonly submit = input<ButtonOptions>();
  readonly loading = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the `<form>`, but for `data-slot`. */
  readonly rootAttrs = input<RootAttrs>();
  /** Handles the valid form, as with `UiForm`. */
  readonly handleSubmit = input<(event: FormSubmitEvent<FormOutput<Schema, AuthState>>) => unknown>();
  readonly submitted = output<FormSubmitEvent<FormOutput<Schema, AuthState>>>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  /** What is typed, by the name of the field. */
  readonly state: AuthState = reactiveState<AuthState>({});

  private readonly t = useLocale().t;
  protected readonly button = computed<ButtonOptions>(() => ({
    type: 'submit', label: this.t('authForm.submit'), block: true, loading: this.loading(), ...this.submit(),
  }));
  protected readonly formAttrs = computed<RootAttrs>(() => ({ ...this.rootAttrs(), 'data-slot': 'form' }));
  protected readonly styles = componentTheme('authForm', theme);
}
