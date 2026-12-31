import { Component, input, output, signal } from '@angular/core';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiInput } from '@ui/input/input';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './password-input.i18n';

@Component({
  selector: 'app-webside-form-password-input',
  imports: [UiButton, UiInput, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './password-input.html',
})
export class WebsideFormPasswordInput {
  readonly modelValue = input<string>();
  readonly toggleAriaLabel = input<string>();
  readonly placeholder = input<string>();
  readonly autocomplete = input<string>();
  readonly icon = input<string>();
  readonly size = input<string>();
  readonly color = input<string>();
  readonly disabled = input<boolean>();

  /** Not a `model`: a form may start without a password, and this only ever writes text. */
  readonly modelValueChange = output<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Form/PasswordInput', MESSAGES);
  protected readonly showPassword = signal(false);
}
