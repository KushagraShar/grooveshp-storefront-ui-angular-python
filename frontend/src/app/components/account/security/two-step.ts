import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { TranslatedText } from '@core/translated-text';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { ShopTime } from '@app/components/shop-time';
import { useAccountSecurity } from '@app/composables/use-account-security';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { recoveryCodesRunningLow } from '@app/utils/recovery-codes';
import { MESSAGES } from './two-step.i18n';

/**
 * Two-step verification at a glance, as the boards draw it: a tile per
 * second factor the store supports — the authenticator app, passkeys and
 * security keys, recovery codes — saying whether it is on, with the one
 * action that changes it. Each action opens that factor's own page, but
 * managing passkeys, whose list is on the Security page itself.
 *
 * Recovery codes exist only once another factor is on (allauth creates
 * them with it), so their tile waits for one.
 */
@Component({
  selector: 'app-account-security-two-step',
  imports: [ShopTime, TranslatedText, UiBadge, UiButton, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './two-step.html',
})
export class AccountSecurityTwoStep {
  protected readonly recoveryCodesRunningLow = recoveryCodesRunningLow;

  protected readonly i18n = useStoreI18n('components/Account/Security/TwoStep', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly accountSecurity = useAccountSecurity();
  protected readonly epoch = (seconds: number) => new Date(seconds * 1000).toISOString();
}
