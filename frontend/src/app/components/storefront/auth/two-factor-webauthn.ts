import { Component, input, output } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { AuthChangeEvent, AuthenticatorType } from '@shared/constants/index';
import { Account2FaAuthenticateFlow } from '@app/components/account/2fa/authenticate-flow';
import { AuthPanel } from '@app/components/auth/panel';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWebAuthnChallenge } from '@app/composables/use-web-authn-sign-in';
import { MESSAGES } from './two-factor-webauthn.i18n';

@Component({
  selector: 'app-storefront-auth-two-factor-webauthn',
  imports: [Account2FaAuthenticateFlow, AuthPanel, UiAlert, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './two-factor-webauthn.html',
})
export class StorefrontAuthTwoFactorWebauthn {
  readonly getWebAuthnRequestOptionsForAuthentication = output<void>();
  readonly authenticateUsingWebAuthn = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly AuthenticatorType = AuthenticatorType;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/Auth/TwoFactorWebauthn', MESSAGES);
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.FLOW_UPDATED);
    /**
     * Asks the browser for the key. Started by the shopper's click, not on
     * load: Safari refuses a WebAuthn request without a user gesture.
     */
    const {
      loading,
      failed: hasError,
      submit: onSubmit,
    } = scope(() =>
      useWebAuthnChallenge('authenticate', {
        success: () => ({
          title: t('success.title'),
          description: t('success.description'),
          color: 'success',
          icon: 'i-lucide-circle-check',
        }),
        onDone: () => {
          this.getWebAuthnRequestOptionsForAuthentication.emit();
          this.authenticateUsingWebAuthn.emit();
        },
      }),
    );
    return { t, loading, hasError, onSubmit };
  });
}
