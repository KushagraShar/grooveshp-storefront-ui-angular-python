import { Component, output, viewChild } from '@angular/core';
import { watch } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { AuthDailyLimit } from '@app/components/auth/daily-limit';
import { AuthResendCode } from '@app/components/auth/resend-code';
import { AuthStepEnded } from '@app/components/auth/step-ended';
import useAllAuthAuthentication from '@app/composables/use-all-auth-authentication';
import { useLoginCodeConfirm } from '@app/composables/use-login-code-confirm';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './confirm-form.i18n';

@Component({
  selector: 'app-account-login-code-confirm-form',
  imports: [AuthDailyLimit, AuthResendCode, AuthStepEnded, UiAlert, UiButton, UiForm, UiFormField, UiPinInput],
  host: { 'data-host': '' },
  templateUrl: './confirm-form.html',
})
export class AccountLoginCodeConfirmForm {
  readonly confirmLoginCode = output<void>();
  readonly limited = output<void>();

  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  private readonly codeInput = viewChild<UiPinInput>('codeInputRef');

  protected readonly allAuthAuthentication = useAllAuthAuthentication();
  protected readonly i18n = useStoreI18n('components/Account/Login/Code/ConfirmForm', MESSAGES);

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
