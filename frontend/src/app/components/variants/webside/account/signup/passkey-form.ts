import { Component, output, viewChild } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiAuthForm } from '@ui/auth-form/auth-form';
import type { AuthFormField } from '@ui/auth-form/auth-form';
import { UiSlot } from '@ui/core/slot';
import { UiLink } from '@ui/link/link';
import { UiSeparator } from '@ui/separator/separator';
import { MarketingOptOut } from '@app/components/marketing-opt-out';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useKeepTypedInAuthForm } from '@app/composables/use-keep-typed-in-auth-form';
import { useSignUpByPasskey } from '@app/composables/use-sign-up-by-passkey';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './passkey-form.i18n';

@Component({
  selector: 'app-webside-account-signup-passkey-form',
  imports: [MarketingOptOut, UiAlert, UiAuthForm, UiLink, UiSeparator, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './passkey-form.html',
})
export class WebsideAccountSignupPasskeyForm {
  readonly signUpByPasskey = output<void>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Account/Signup/PasskeyForm', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly signUpByPasskeyState = useSignUpByPasskey({
    created: () => ({
      title: this.i18n.t('success.title'),
      description: this.i18n.t('success.description'),
      color: 'success',
      icon: 'i-heroicons-check-circle',
    }),
    onSignedUp: () => this.signUpByPasskey.emit(),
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
