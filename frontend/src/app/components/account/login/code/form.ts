import { Component, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiLink } from '@ui/link/link';
import { AuthDailyLimit } from '@app/components/auth/daily-limit';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useLoginCodeRequest } from '@app/composables/use-login-code-request';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './form.i18n';

@Component({
  selector: 'app-account-login-code-form',
  imports: [AuthDailyLimit, UiAlert, UiButton, UiForm, UiFormField, UiInput, UiLink],
  host: { 'data-host': '' },
  templateUrl: './form.html',
})
export class AccountLoginCodeForm {
  readonly requestLoginCode = output<void>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/Account/Login/Code/Form', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly loginCodeRequest = useLoginCodeRequest({
    sent: () => ({
      title: this.i18n.t('success.title'),
      description: this.i18n.t('success.description'),
      color: 'success',
      icon: 'i-heroicons-check-circle',
    }),
    onRequested: () => this.requestLoginCode.emit(),
  });
}
