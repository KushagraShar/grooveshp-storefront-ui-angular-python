import { Component, viewChild } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiAuthForm } from '@ui/auth-form/auth-form';
import type { AuthFormField } from '@ui/auth-form/auth-form';
import { UiSlot } from '@ui/core/slot';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiLink } from '@ui/link/link';
import { useToast } from '@ui/toast/use-toast';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useKeepTypedInAuthForm } from '@app/composables/use-keep-typed-in-auth-form';
import { usePasswordResetRequest } from '@app/composables/use-password-reset-request';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reset-form.i18n';

@Component({
  selector: 'app-webside-account-password-reset-form',
  imports: [UiAlert, UiAuthForm, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './reset-form.html',
})
export class WebsideAccountPasswordResetForm {
  private readonly toast = useToast();
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly i18n = useStoreI18n('components/variants/webside/Account/Password/ResetForm', MESSAGES);
  protected readonly passwordResetRequest = usePasswordResetRequest();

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

  protected async onSubmit(event: FormSubmitEvent<{ email: string }>) {
    if (!(await this.passwordResetRequest.request(event.data.email))) return;
    this.toast.add({
      title: this.i18n.t('password.reset.request.success'),
      description: this.i18n.t('success.description'),
      color: 'success',
      icon: 'i-heroicons-check-circle',
    });
  }
}
