import { Component, computed, input } from '@angular/core';
import { useState } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { navigateTo } from '@core/routing/navigation';
import { UiAlert } from '@ui/alert/alert';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiPageCard } from '@ui/page-card/page-card';
import { AuthChangeEvent, AuthenticatorType } from '@shared/constants/index';
import type { AuthChangeEventType } from '@shared/types/all-auth';
import { WebsideAccount2FaAuthenticateCode } from '@app/components/variants/webside/account/2fa/authenticate-code';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-totp.i18n';

@Component({
  selector: 'app-webside-storefront-auth-two-factor-totp',
  imports: [UiAlert, UiAttrs, UiBreadcrumb, UiContainer, UiIcon, UiPageCard, WebsideAccount2FaAuthenticateCode],
  host: { 'data-host': '' },
  templateUrl: './two-factor-totp.html',
})
export class WebsideStorefrontAuthTwoFactorTotp {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly AuthenticatorType = AuthenticatorType;

  protected readonly state = asyncSetup(async () => {
    const authEvent = useState<AuthChangeEventType>('authEvent');
    const localePath = useLocalePath();
    // Links between auth pages keep the destination the shopper came with.
    const { authLink } = useAuthLinks();
    const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/TwoFactorTotp', MESSAGES);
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
        to: localePath(authLink('account-2fa-authenticate-totp')),
        label: t('breadcrumb.items.account-2fa-authenticate-totp.label'),
        icon: t('breadcrumb.items.account-2fa-authenticate-totp.icon'),
        current: true,
      },
    ]);
    // Only redirect if authEvent is defined and is the wrong event. On hard
    // refresh there is none yet (the server knows of no event); without
    // the defined-check, every direct visit would bounce to home.
    if (authEvent() !== undefined && authEvent() !== AuthChangeEvent.FLOW_UPDATED) {
      await navigateTo(localePath('index'));
    }
    return { t, items };
  });
}
