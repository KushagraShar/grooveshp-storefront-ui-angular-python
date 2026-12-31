import { Component, output, viewChild } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiAuthForm } from '@ui/auth-form/auth-form';
import type { AuthFormField } from '@ui/auth-form/auth-form';
import { UiSlot } from '@ui/core/slot';
import { UiLink } from '@ui/link/link';
import { AuthDailyLimit } from '@app/components/auth/daily-limit';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useKeepTypedInAuthForm } from '@app/composables/use-keep-typed-in-auth-form';
import { useLoginCodeRequest } from '@app/composables/use-login-code-request';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './form.i18n';

@Component({
  selector: 'app-webside-account-login-code-form',
  imports: [AuthDailyLimit, UiAlert, UiAuthForm, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './form.html',
})
export class WebsideAccountLoginCodeForm {
  readonly requestLoginCode = output<void>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Account/Login/Code/Form', MESSAGES);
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

  protected readonly fields: AuthFormField[] = [
    {
      name: 'email',
      type: 'email',
      label: this.i18n.t('email.title'),
      placeholder: 'example@email.com',
      required: true,
    },
  ];

  private readonly authForm = viewChild<UiAuthForm>('authFormRef');

  constructor() {
    useKeepTypedInAuthForm(this.authForm, ['email']);
  }
}
