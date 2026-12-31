import { Component, computed, input } from '@angular/core';
import { useApp } from '@core/app-context';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { lastMoment } from '@shared/utils/shop-day';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useMyGiftCards } from '@app/composables/use-my-gift-cards';
import { useShopDate } from '@app/composables/use-shop-date';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { describeApiError } from '@app/utils/api-error';
import { MESSAGES } from './gift-cards.i18n';

@Component({
  selector: 'app-webside-storefront-account-gift-cards',
  imports: [UiButton, UiCard, UiIcon, UiSkeleton, WebsideAccountAreaPageWrapper, WebsidePageTitle],
  host: { 'data-host': '' },
  templateUrl: './gift-cards.html',
})
export class WebsideStorefrontAccountGiftCards {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly lastMoment = lastMoment;
  protected readonly Number = Number;
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Account/GiftCards', MESSAGES);
  protected readonly shopDate = useShopDate();
  protected readonly nuxtApp = useApp();
  protected readonly localePath = useLocalePath();

  // Not awaited: the page shows its own loading state meanwhile.
  protected readonly myGiftCards = useMyGiftCards();

  // Why the list did not load: Django's reason when it gave one.
  protected readonly loadError = computed(
    () => describeApiError(this.myGiftCards.error(), { fallback: this.i18n.t('load_error') }).description,
  );

  protected readonly cards = computed(() => this.myGiftCards.data()?.results ?? []);
  protected readonly loading = computed(() => this.myGiftCards.status() === 'pending');

  constructor() {
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => this.i18n.t('title') });
  }
}
