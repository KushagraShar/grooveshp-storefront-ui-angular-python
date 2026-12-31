import { Component, input } from '@angular/core';
import { useState } from '@core/app-context';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { navigateTo } from '@core/routing/navigation';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { AuthChangeEvent, AuthenticatorType } from '@shared/constants/index';
import type { AuthChangeEventType } from '@shared/types/all-auth';
import { Account2FaAuthenticateCode } from '@app/components/account/2fa/authenticate-code';
import { AuthPanel } from '@app/components/auth/panel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './two-factor-totp.i18n';

@Component({
  selector: 'app-storefront-auth-two-factor-totp',
  imports: [Account2FaAuthenticateCode, AuthPanel],
  host: { 'data-host': '' },
  templateUrl: './two-factor-totp.html',
})
export class StorefrontAuthTwoFactorTotp {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly AuthenticatorType = AuthenticatorType;

  protected readonly state = asyncSetup(async () => {
    const authEvent = useState<AuthChangeEventType>('authEvent');
    const localePath = useLocalePath();
    const { t } = useStoreI18n('components/Storefront/Auth/TwoFactorTotp', MESSAGES);
    const tenantStore = useTenantStore();
    useHead({ title: () => t('title') });
    // Only redirect if authEvent is defined and is the wrong event. On hard
    // refresh authEvent.value is undefined (useState has no SSR value); without
    // the defined-check, every direct visit would bounce to home.
    if (authEvent() !== undefined && authEvent() !== AuthChangeEvent.FLOW_UPDATED) {
      await navigateTo(localePath('index'));
    }
    return { t, tenantStore };
  });
}
