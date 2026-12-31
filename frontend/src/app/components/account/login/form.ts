import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiLink } from '@ui/link/link';
import { UiSeparator } from '@ui/separator/separator';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { AccountProviderList } from '@app/components/account/provider/list';
import { AuthSignInRefused } from '@app/components/auth/sign-in-refused';
import { FormPasswordInput } from '@app/components/form/password-input';
import { WebAuthnLoginButton } from '@app/components/web-authn/login-button';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useLogin } from '@app/composables/use-login';
import { useSocialProviders } from '@app/composables/use-social-providers';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useAuthStore } from '@app/stores/auth';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './form.i18n';

/**
 * Signing in, every way the store offers, in the board's order: a
 * passkey, then email and password (with the one-time code beside it),
 * then the store's social providers, then the way to an account.
 *
 * The sign-in page and the dialog for blog comments, post likes and product
 * favourites supply their own headings, so the form has no heading or logo.
 */
@Component({
  selector: 'app-account-login-form',
  imports: [
    AccountProviderList,
    AuthSignInRefused,
    FormPasswordInput,
    UiButton,
    UiForm,
    UiFormField,
    UiInput,
    UiLink,
    UiSeparator,
    UiSkeleton,
    UiSlot,
    WebAuthnLoginButton,
  ],
  host: { 'data-host': '' },
  templateUrl: './form.html',
})
export class AccountLoginForm {
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/Account/Login/Form', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly authStore = useAuthStore();
  protected readonly socialProviders = useSocialProviders();
  protected readonly login = useLogin();
  readonly performLogin = this.login.performLogin;
  readonly isSubmitting = this.login.isSubmitting;
}
