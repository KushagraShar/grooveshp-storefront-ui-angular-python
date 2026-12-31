import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { TranslatedText } from '@core/translated-text';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { GiftCard } from '@shared/openapi/types.gen';
import { lastMoment } from '@shared/utils/shop-day';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountPageHeader } from '@app/components/account/page-header';
import { ShopTime } from '@app/components/shop-time';
import { useMyGiftCards } from '@app/composables/use-my-gift-cards';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreSettings } from '@app/composables/use-store-settings';
import { describeApiError } from '@app/utils/api-error';
import { giftCardAmountBound } from '@app/utils/gift-card-amount';
import { MESSAGES } from './gift-cards.i18n';

type CardState = 'usable' | 'used_up' | 'expired' | 'disabled';

/**
 * The gift cards linked to the shopper's account, as the boards draw
 * them: a card each — its code, what is left of what it held, when it
 * expires — inked while it can still pay, quiet once it cannot (used up,
 * expired or disabled). Under them, sending one to someone, with the
 * amounts the store sells when it says.
 */
@Component({
  selector: 'app-storefront-account-gift-cards',
  imports: [
    AccountLoadError,
    AccountPageHeader,
    ShopTime,
    TranslatedText,
    UiAttrs,
    UiButton,
    UiIcon,
    UiSkeleton,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './gift-cards.html',
})
export class StorefrontAccountGiftCards {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;
  protected readonly Number = Number;
  protected readonly lastMoment = lastMoment;

  protected readonly state = asyncSetup(async (scope) => {
    const i18n = useStoreI18n('components/Storefront/Account/GiftCards', MESSAGES);
    const { t, n, locale } = i18n;
    useHead({ title: () => t('title') });
    const localePath = useLocalePath();
    const { data, status, error, refresh } = await useMyGiftCards();
    // Why the list did not load: Django's reason when it gave one.
    const loadError = computed(() => describeApiError(error(), { fallback: t('load_error') }).description);
    const cards = computed(() => data()?.results ?? []);
    const { values } = scope(() => useStoreSettings());
    const minAmount = computed(() => giftCardAmountBound(values()?.giftCardMinAmount));
    const maxAmount = computed(() => giftCardAmountBound(values()?.giftCardMaxAmount));
    function stateOf(card: GiftCard): CardState {
      if (card.status === 'DISABLED') return 'disabled';
      if (card.expiresAt && new Date(card.expiresAt).getTime() <= Date.now()) return 'expired';
      if (Number(card.balance) <= 0) return 'used_up';
      return 'usable';
    }
    return { i18n, t, n, locale, localePath, data, status, refresh, loadError, cards, minAmount, maxAmount, stateOf };
  });
}
