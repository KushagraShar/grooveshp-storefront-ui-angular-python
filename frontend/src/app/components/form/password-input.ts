import { Component, input, output, signal } from '@angular/core';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiInput } from '@ui/input/input';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './password-input.i18n';

@Component({
  selector: 'app-form-password-input',
  imports: [UiButton, UiInput, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './password-input.html',
})
export class FormPasswordInput {
  readonly modelValue = input<string>();
  readonly toggleAriaLabel = input<string>();
  readonly disabled = input<boolean>();

  readonly modelValueChange = output<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Form/PasswordInput', MESSAGES);
  protected readonly showPassword = signal(false);
}
