import { Component } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { FormPasswordInput } from '@app/components/form/password-input';
import { FormPasswordStrengthMeter } from '@app/components/form/password-strength-meter';
import { usePasswordResetConfirm } from '@app/composables/use-password-reset-confirm';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './reset-confirm-form.i18n';

@Component({
  selector: 'app-account-password-reset-confirm-form',
  imports: [FormPasswordInput, FormPasswordStrengthMeter, UiAlert, UiButton, UiForm, UiFormField],
  host: { 'data-host': '' },
  templateUrl: './reset-confirm-form.html',
})
export class AccountPasswordResetConfirmForm {
  protected readonly String = String;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Account/Password/ResetConfirmForm', MESSAGES);
    const { key, hasError, isSubmitting, newPassword1, newPassword2, schema, onSubmit } = await usePasswordResetConfirm(
      {
        mismatch: () => t('errors.match'),
        successDescription: () => t('success.description'),
        successIcon: 'i-lucide-circle-check',
      },
    );
    return { t, key, hasError, isSubmitting, newPassword1, newPassword2, schema, onSubmit };
  });
}
