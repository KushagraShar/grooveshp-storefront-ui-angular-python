import { Component, input, output, viewChild } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { Flows } from '@shared/constants/index';
import type { AuthenticatorTypeValues } from '@shared/types/all-auth';
import { usePendingFlowGuard } from '@app/composables/use-auth-flow-guard';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTwoFactorAuthenticate } from '@app/composables/use-two-factor-authenticate';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './authenticate-code.i18n';
import { Account2FaAuthenticateFlow } from './authenticate-flow';

@Component({
  selector: 'app-account2-fa-authenticate-code',
  imports: [Account2FaAuthenticateFlow, UiAlert, UiButton, UiForm, UiFormField, UiInput, UiPinInput],
  host: { 'data-host': '' },
  templateUrl: './authenticate-code.html',
})
export class Account2FaAuthenticateCode {
  readonly authenticatorType = input.required<AuthenticatorTypeValues>();

  readonly twoFaAuthenticate = output<void>();

  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  private readonly codeInput = viewChild<UiInput | UiPinInput>('codeInputRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Account/2Fa/AuthenticateCode', MESSAGES);
    await usePendingFlowGuard(Flows.MFA_AUTHENTICATE);
    const { isRecovery, codeLength, code, recoveryCode, codeString, schema, showError, onSubmit } = scope(() =>
      useTwoFactorAuthenticate({
        input: () => this.codeInput(),
        authenticatorType: () => this.authenticatorType(),
        recoveryInOneField: true,
        lengthMessage: (digits) => t('validation.code.length', { n: digits }),
        success: () => ({
          title: t('success.logged_in'),
          description: t('success.description'),
          color: 'success',
          icon: 'i-heroicons-check-circle',
        }),
        onAuthenticated: () => this.twoFaAuthenticate.emit(),
      }),
    );
    return { t, isRecovery, codeLength, code, recoveryCode, codeString, schema, showError, onSubmit };
  });
}
