import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LoyaltyReadingStreak } from '@app/components/loyalty/reading-streak';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideLoyaltyReferral } from '@app/components/variants/webside/loyalty/referral';
import { WebsideLoyaltySummary } from '@app/components/variants/webside/loyalty/summary';
import { WebsideLoyaltyTierSystem } from '@app/components/variants/webside/loyalty/tier-system';
import { WebsideLoyaltyTransactions } from '@app/components/variants/webside/loyalty/transactions';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './loyalty.i18n';

@Component({
  selector: 'app-webside-storefront-account-loyalty',
  imports: [
    LoyaltyReadingStreak,
    WebsideAccountAreaPageWrapper,
    WebsideLoyaltyReferral,
    WebsideLoyaltySummary,
    WebsideLoyaltyTierSystem,
    WebsideLoyaltyTransactions,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './loyalty.html',
})
export class WebsideStorefrontAccountLoyalty {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Account/Loyalty', MESSAGES);

  constructor() {
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => this.i18n.t('title') });
  }
}
