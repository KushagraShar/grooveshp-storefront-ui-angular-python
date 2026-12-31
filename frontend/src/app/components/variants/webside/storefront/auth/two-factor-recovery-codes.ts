import { Component, computed, input } from '@angular/core';
import { useState } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { log } from '@core/log';
import { navigateTo } from '@core/routing/navigation';
import { UiAlert } from '@ui/alert/alert';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiPageCard } from '@ui/page-card/page-card';
import { AuthChangeEvent, AuthenticatorType } from '@shared/constants/index';
import type { AuthChangeEventType } from '@shared/types/all-auth';
import { WebsideAccount2FaAuthenticateCode } from '@app/components/variants/webside/account/2fa/authenticate-code';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-recovery-codes.i18n';

@Component({
  selector: 'app-webside-storefront-auth-two-factor-recovery-codes',
  imports: [UiAlert, UiAttrs, UiBreadcrumb, UiContainer, UiIcon, UiPageCard, UiSlot, WebsideAccount2FaAuthenticateCode],
  host: { 'data-host': '' },
  templateUrl: './two-factor-recovery-codes.html',
})
export class WebsideStorefrontAuthTwoFactorRecoveryCodes {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly AuthenticatorType = AuthenticatorType;

  protected readonly state = asyncSetup(async () => {
    const authEvent = useState<AuthChangeEventType>('authEvent');
    const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/TwoFactorRecoveryCodes', MESSAGES);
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
        to: localePath(authLink('account-2fa-authenticate-recovery-codes')),
        label: t('breadcrumb.items.account-2fa-authenticate-recovery-codes.label'),
        icon: t('breadcrumb.items.account-2fa-authenticate-recovery-codes.icon'),
        current: true,
      },
    ]);
    if (authEvent() !== undefined && authEvent() !== AuthChangeEvent.FLOW_UPDATED) {
      log.info({ tag: 'auth', message: 'Redirecting to index', event: authEvent() });
      await navigateTo(localePath('index'));
    }
    return { t, items };
  });
}
