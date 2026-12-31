import { Component, input } from '@angular/core';
import { useState } from '@core/app-context';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { log } from '@core/log';
import { navigateTo } from '@core/routing/navigation';
import { UiAlert } from '@ui/alert/alert';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { AuthChangeEvent, AuthenticatorType } from '@shared/constants/index';
import type { AuthChangeEventType } from '@shared/types/all-auth';
import { Account2FaAuthenticateCode } from '@app/components/account/2fa/authenticate-code';
import { AuthPanel } from '@app/components/auth/panel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './two-factor-recovery-codes.i18n';

@Component({
  selector: 'app-storefront-auth-two-factor-recovery-codes',
  imports: [Account2FaAuthenticateCode, AuthPanel, UiAlert],
  host: { 'data-host': '' },
  templateUrl: './two-factor-recovery-codes.html',
})
export class StorefrontAuthTwoFactorRecoveryCodes {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly AuthenticatorType = AuthenticatorType;

  protected readonly state = asyncSetup(async () => {
    const authEvent = useState<AuthChangeEventType>('authEvent');
    const { t } = useStoreI18n('components/Storefront/Auth/TwoFactorRecoveryCodes', MESSAGES);
    const localePath = useLocalePath();
    useHead({ title: () => t('title') });
    if (authEvent() !== undefined && authEvent() !== AuthChangeEvent.FLOW_UPDATED) {
      log.info({ tag: 'auth', message: 'Redirecting to index', event: authEvent() });
      await navigateTo(localePath('index'));
    }
    return { t };
  });
}
