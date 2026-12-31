import { Component, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiSeparator } from '@ui/separator/separator';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useCreatePasskeyAtSignup } from '@app/composables/use-create-passkey-at-signup';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './create-passkey-form.i18n';

@Component({
  selector: 'app-webside-account-signup-create-passkey-form',
  imports: [UiAlert, UiButton, UiForm, UiFormField, UiInput, UiSeparator],
  host: { 'data-host': '' },
  templateUrl: './create-passkey-form.html',
})
export class WebsideAccountSignupCreatePasskeyForm {
  readonly getWebAuthnCreateOptionsAtSignup = output<void>();
  readonly signupWebAuthnCredential = output<void>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/variants/webside/Account/Signup/CreatePasskeyForm', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly createPasskeyAtSignup = useCreatePasskeyAtSignup({
    t: this.i18n.t,
    created: () => ({
      title: this.i18n.t('success.title'),
      description: this.i18n.t('success.description'),
      color: 'success',
      icon: 'i-heroicons-check-circle',
    }),
    onCreated: () => {
      this.getWebAuthnCreateOptionsAtSignup.emit();
      this.signupWebAuthnCredential.emit();
    },
  });
}
