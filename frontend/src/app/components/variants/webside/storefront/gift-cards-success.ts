import { Component, input } from '@angular/core';
import { useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useGiftCardPurchaseStatus } from '@app/composables/use-gift-card-purchase-status';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './gift-cards-success.i18n';

@Component({
  selector: 'app-webside-storefront-gift-cards-success',
  imports: [UiButton, UiCard, UiIcon, WebsidePageTitle, WebsidePageWrapper],
  host: { 'data-host': '' },
  templateUrl: './gift-cards-success.html',
})
export class WebsideStorefrontGiftCardsSuccess {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/GiftCardsSuccess', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly giftCardPurchaseStatus = useGiftCardPurchaseStatus();

  constructor() {
    useSeoMeta({
      title: () => this.i18n.t('title'),
    });
  }
}
