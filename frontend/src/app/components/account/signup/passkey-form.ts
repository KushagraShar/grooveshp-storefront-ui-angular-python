import { Component, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiLink } from '@ui/link/link';
import { MarketingOptOut } from '@app/components/marketing-opt-out';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useSignUpByPasskey } from '@app/composables/use-sign-up-by-passkey';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './passkey-form.i18n';

@Component({
  selector: 'app-account-signup-passkey-form',
  imports: [MarketingOptOut, UiAlert, UiButton, UiForm, UiFormField, UiInput, UiLink],
  host: { 'data-host': '' },
  templateUrl: './passkey-form.html',
})
export class AccountSignupPasskeyForm {
  readonly signUpByPasskey = output<void>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/Account/Signup/PasskeyForm', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly signUpByPasskeyState = useSignUpByPasskey({
    onSignedUp: () => this.signUpByPasskey.emit(),
  });
}
