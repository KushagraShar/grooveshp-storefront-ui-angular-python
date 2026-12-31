import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { AccountPageHeader } from '@app/components/account/page-header';
import { LoyaltyReadingStreak } from '@app/components/loyalty/reading-streak';
import { LoyaltyReferral } from '@app/components/loyalty/referral';
import { LoyaltySummary } from '@app/components/loyalty/summary';
import { LoyaltyTransactions } from '@app/components/loyalty/transactions';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './loyalty.i18n';

@Component({
  selector: 'app-storefront-account-loyalty',
  imports: [AccountPageHeader, LoyaltyReadingStreak, LoyaltyReferral, LoyaltySummary, LoyaltyTransactions, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div class="flex flex-col gap-6" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      <app-account-page-header [title]="i18n.t('title')" />
      <app-loyalty-summary />
      <app-loyalty-reading-streak />
      <app-loyalty-referral />
      <app-loyalty-transactions />
    </div>
  `,
})
export class StorefrontAccountLoyalty {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Account/Loyalty', MESSAGES);

  constructor() {
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => this.i18n.t('title') });
  }
}
