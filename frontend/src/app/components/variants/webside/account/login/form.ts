import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useRuntimeConfig } from '@core/runtime-config';
import { UiButton } from '@ui/button/button';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiImage } from '@ui/image/image';
import { UiInput } from '@ui/input/input';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { AuthSignInRefused } from '@app/components/auth/sign-in-refused';
import { TenantLogo } from '@app/components/tenant/logo';
import { WebsideAccountProviderList } from '@app/components/variants/webside/account/provider/list';
import { WebsideFormPasswordInput } from '@app/components/variants/webside/form/password-input';
import { WebsideWebAuthnLoginButton } from '@app/components/variants/webside/web-authn/login-button';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useDevice } from '@app/composables/use-device';
import { useIsPlatformTenant } from '@app/composables/use-is-platform-tenant';
import { useLogin } from '@app/composables/use-login';
import { useSocialProviders } from '@app/composables/use-social-providers';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useAuthStore } from '@app/stores/auth';
import { useTenantStore } from '@app/stores/tenant';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './form.i18n';

@Component({
  selector: 'app-webside-account-login-form',
  imports: [
    AuthSignInRefused,
    TenantLogo,
    UiButton,
    UiForm,
    UiFormField,
    UiImage,
    UiInput,
    UiSkeleton,
    WebsideAccountProviderList,
    WebsideFormPasswordInput,
    WebsideWebAuthnLoginButton,
  ],
  host: { 'data-host': '' },
  templateUrl: './form.html',
})
export class WebsideAccountLoginForm {
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly config = useRuntimeConfig();
  protected readonly i18n = useStoreI18n('components/variants/webside/Account/Login/Form', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly device = useDevice();
  protected readonly tenantStore = useTenantStore();
  protected readonly isPlatform = useIsPlatformTenant();
  protected readonly authStore = useAuthStore();
  protected readonly socialProviders = useSocialProviders();
  protected readonly login = useLogin();
}
