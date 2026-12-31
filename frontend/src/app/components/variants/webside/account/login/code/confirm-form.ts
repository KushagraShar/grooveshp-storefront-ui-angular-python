import { Component, output, viewChild } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { watch } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { UiSeparator } from '@ui/separator/separator';
import { AuthDailyLimit } from '@app/components/auth/daily-limit';
import { AuthStepEnded } from '@app/components/auth/step-ended';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useLoginCodeConfirm } from '@app/composables/use-login-code-confirm';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './confirm-form.i18n';

@Component({
  selector: 'app-webside-account-login-code-confirm-form',
  imports: [AuthDailyLimit, AuthStepEnded, UiAlert, UiButton, UiForm, UiFormField, UiPinInput, UiSeparator, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './confirm-form.html',
})
export class WebsideAccountLoginCodeConfirmForm {
  readonly confirmLoginCode = output<void>();
  readonly limited = output<void>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/variants/webside/Account/Login/Code/ConfirmForm', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  private readonly codeInput = viewChild<UiPinInput>('codeInputRef');

  protected readonly loginCodeConfirm = useLoginCodeConfirm({
    input: () => this.codeInput(),
    welcome: () => ({
      title: this.i18n.t('logged_in'),
      description: this.i18n.t('welcome_back'),
      color: 'success',
      icon: 'i-heroicons-check-circle',
    }),
    onConfirmed: () => this.confirmLoginCode.emit(),
  });

  constructor() {
    // The page around the form stops asking for a code too.
    watch(this.loginCodeConfirm.limit, () => this.limited.emit());
  }
}
