import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { navigateTo } from '@core/routing/navigation';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { FormPasswordInput } from '@app/components/form/password-input';
import { FormPasswordStrengthMeter } from '@app/components/form/password-strength-meter';
import { usePasswordChange } from '@app/composables/use-password-change';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './change-form.i18n';

/**
 * Change the password, or set one on an account that signs in without
 * (social sign-in, a passkey, a code): the current password is asked
 * only when there is one. The strength meter is the sign-up form's, and
 * advisory only. Done or cancelled, the shopper goes back to the
 * Security page.
 */
@Component({
  selector: 'app-account-password-change-form',
  imports: [FormPasswordInput, FormPasswordStrengthMeter, UiButton, UiForm, UiFormField],
  host: { 'data-host': '' },
  templateUrl: './change-form.html',
})
export class AccountPasswordChangeForm {
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly localePath = useLocalePath();
  protected readonly i18n = useStoreI18n('components/Account/Password/ChangeForm', MESSAGES);

  protected readonly passwordChange = usePasswordChange({
    fieldLabels: () => ({ field: this.i18n.t('new'), other: this.i18n.t('confirm') }),
  });

  protected async onSubmit() {
    if (await this.passwordChange.submit()) await navigateTo(this.localePath('account-security'));
  }
}
