import { Component, input, output, viewChild } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiPinInput } from '@ui/pin-input/pin-input';
import { Flows } from '@shared/constants/index';
import type { AuthenticatorTypeValues } from '@shared/types/all-auth';
import { usePendingFlowGuard } from '@app/composables/use-auth-flow-guard';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTwoFactorAuthenticate } from '@app/composables/use-two-factor-authenticate';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './authenticate-code.i18n';
import { WebsideAccount2FaAuthenticateFlow } from './authenticate-flow';

@Component({
  selector: 'app-webside-account2-fa-authenticate-code',
  imports: [UiAlert, UiButton, UiForm, UiFormField, UiPinInput, UiSlot, WebsideAccount2FaAuthenticateFlow],
  host: { 'data-host': '' },
  templateUrl: './authenticate-code.html',
})
export class WebsideAccount2FaAuthenticateCode {
  readonly authenticatorType = input.required<AuthenticatorTypeValues>();

  readonly twoFaAuthenticate = output<void>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  private readonly codeInput = viewChild<UiPinInput>('codeInputRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Account/2Fa/AuthenticateCode', MESSAGES);
    await usePendingFlowGuard(Flows.MFA_AUTHENTICATE);
    const { codeLength, code, codeString, schema, showError, onSubmit } = scope(() =>
      useTwoFactorAuthenticate({
        input: () => this.codeInput(),
        authenticatorType: () => this.authenticatorType(),
        recoveryInOneField: false,
        lengthMessage: () => t('validation.code.length'),
        success: () => ({
          title: t('success.logged_in'),
          description: t('success.description'),
          color: 'success',
          icon: 'i-heroicons-check-circle',
        }),
        onAuthenticated: () => this.twoFaAuthenticate.emit(),
      }),
    );
    return { t, codeLength, code, codeString, schema, showError, onSubmit };
  });
}
