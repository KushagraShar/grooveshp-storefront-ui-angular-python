import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { AuthChangeEvent, Flows } from '@shared/constants/index';
import { Account2FaReauthenticateFlow } from '@app/components/account/2fa/reauthenticate-flow';
import { AuthPanel } from '@app/components/auth/panel';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useEmailCodeReauthentication } from '@app/composables/use-email-code-reauthentication';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reauthenticate-by-code.i18n';

@Component({
  selector: 'app-storefront-auth-reauthenticate-by-code',
  imports: [Account2FaReauthenticateFlow, AuthPanel, UiButton],
  host: { 'data-host': '' },
  templateUrl: './reauthenticate-by-code.html',
})
export class StorefrontAuthReauthenticateByCode {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly Flows = Flows;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/Auth/ReauthenticateByCode', MESSAGES);
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    const { maskedAddress, sending, requestCode } = scope(() => useEmailCodeReauthentication());
    function onSubmit() {
      return requestCode(() => ({
        title: t('sent'),
        color: 'success',
        icon: 'i-lucide-circle-check',
      }));
    }
    return { t, maskedAddress, sending, onSubmit };
  });
}
