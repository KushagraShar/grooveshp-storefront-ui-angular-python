import { Component, computed, input, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiPageCard } from '@ui/page-card/page-card';
import { AuthChangeEvent, AuthenticatorType } from '@shared/constants/index';
import { WebsideAccount2FaAuthenticateFlow } from '@app/components/variants/webside/account/2fa/authenticate-flow';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWebAuthnChallenge } from '@app/composables/use-web-authn-sign-in';
import { MESSAGES } from './two-factor-webauthn.i18n';

@Component({
  selector: 'app-webside-storefront-auth-two-factor-webauthn',
  imports: [
    UiAlert,
    UiAttrs,
    UiBreadcrumb,
    UiButton,
    UiContainer,
    UiIcon,
    UiPageCard,
    UiSlot,
    WebsideAccount2FaAuthenticateFlow,
  ],
  host: { 'data-host': '' },
  templateUrl: './two-factor-webauthn.html',
})
export class WebsideStorefrontAuthTwoFactorWebauthn {
  readonly getWebAuthnRequestOptionsForAuthentication = output<void>();
  readonly authenticateUsingWebAuthn = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly AuthenticatorType = AuthenticatorType;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/TwoFactorWebauthn', MESSAGES);
    const localePath = useLocalePath();
    // Links between auth pages keep the destination the shopper came with.
    const { authLink } = useAuthLinks();
    const items = computed(() => [
      {
        to: localePath('index'),
        label: t('breadcrumb.items.index.label'),
        icon: t('breadcrumb.items.index.icon'),
      },
      {
        to: localePath(authLink('account-login')),
        label: t('breadcrumb.items.account-login.label'),
        icon: t('breadcrumb.items.account-login.icon'),
      },
      {
        to: localePath(authLink('account-2fa-authenticate-webauthn')),
        label: t('breadcrumb.items.account-2fa-authenticate-webauthn.label'),
        icon: t('breadcrumb.items.account-2fa-authenticate-webauthn.icon'),
        current: true,
      },
    ]);
    await useAuthEventGuard(AuthChangeEvent.FLOW_UPDATED);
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
          icon: 'i-heroicons-check-circle',
        }),
        onDone: () => {
          this.getWebAuthnRequestOptionsForAuthentication.emit();
          this.authenticateUsingWebAuthn.emit();
        },
      }),
    );
    return { t, items, loading, hasError, onSubmit };
  });
}
