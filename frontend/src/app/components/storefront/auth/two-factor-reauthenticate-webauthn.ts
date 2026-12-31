import { Component, input, output } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { AuthChangeEvent } from '@shared/constants/index';
import { Account2FaReauthenticateFlow } from '@app/components/account/2fa/reauthenticate-flow';
import { AuthPanel } from '@app/components/auth/panel';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWebAuthnChallenge } from '@app/composables/use-web-authn-sign-in';
import { MESSAGES } from './two-factor-reauthenticate-webauthn.i18n';

@Component({
  selector: 'app-storefront-auth-two-factor-reauthenticate-webauthn',
  imports: [Account2FaReauthenticateFlow, AuthPanel, UiAlert, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './two-factor-reauthenticate-webauthn.html',
})
export class StorefrontAuthTwoFactorReauthenticateWebauthn {
  readonly getWebAuthnRequestOptionsForReauthentication = output<void>();
  readonly reauthenticateUsingWebAuthn = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/Auth/TwoFactorReauthenticateWebauthn', MESSAGES);
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    /** Started by the shopper's click: Safari refuses WebAuthn without a user gesture. */
    const {
      loading,
      failed,
      submit: onSubmit,
    } = scope(() =>
      useWebAuthnChallenge('reauthenticate', {
        success: () => ({ title: t('success'), color: 'success', icon: 'i-lucide-circle-check' }),
        onDone: () => {
          this.getWebAuthnRequestOptionsForReauthentication.emit();
          this.reauthenticateUsingWebAuthn.emit();
        },
      }),
    );
    return { t, loading, failed, onSubmit };
  });
}
