import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { onMounted } from '@core/lifecycle';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useRequestHeaders } from '@core/request';
import { useAnswerExpiry } from './use-answer-expiry';
import { useApi } from './use-api';
import { useB2BPricing } from './use-b2b-pricing';
import { useStoreFeature } from './use-store-feature';

/**
 * The promotions a shopper can read about before building a cart, for the
 * `/offers` page and for the product page's offer panel
 * (`components/storefront/offers.ts`, `components/product/offers.ts` and the
 * tenants' own). How a row reads (headline,
 * conditions, expiry) is `usePromotionOffer`'s.
 *
 * `languageCode` is not optional in practice: Django resolves an offer's
 * name and description server-side, so without it the page renders the
 * store's default language whatever locale it is on. The key carries the
 * locale too, or the first one fetched would be reused for the other.
 */

/** Every live public promotion of the store. */
export function usePublicPromotions() {
  const { locale } = useApp().$i18n;

  return useApi('/api/promotions', {
    key: () => `public-offers-${locale()}`,
    headers: useRequestHeaders(),
    query: { languageCode: locale },
    default: () => [],
  });
}

/**
 * The offers that matter to one product, split into those about the item
 * itself (it is named, given away or in a targeted category) and the
 * store-wide ones, which are true of every product and so are context
 * rather than news.
 *
 * Two-tier gate, fail CLOSED: the REQUEST is gated on the store's
 * `promotions` feature, not just the render. Django answers 404 for a
 * store without promotions, a wasted round trip on the hot product page.
 * `default` still covers the enabled-but-empty case.
 *
 * The rows are the offers as THIS shopper sees them. The price an offer
 * makes, and the earlier price, the percent and the price per unit beside
 * it, are the consumer's, and the response is cached for everybody. A
 * shopper with a wholesale price of the product is charged another one, so
 * their rows have none and say the offer's terms alone.
 *
 * A row holds until its `validUntil`: the offer's own end, or that of another
 * promotion its price rests on, which may have no row. It leaves an open page
 * at that moment, and the answer is asked for again (`useAnswerExpiry`).
 */
export async function useProductPromotions(productId: MaybeSignal<number>) {
  const { locale } = useApp().$i18n;
  const promotionsEnabled = useStoreFeature('promotions');
  const { register, isWholesale } = useB2BPricing();
  onMounted(() => register(toValue(productId)));
  const answerExpiry = useAnswerExpiry();

  const answer = await useApi(() => `/api/promotions/product/${toValue(productId)}`, {
    key: () => `product-offers-${toValue(productId)}-${locale()}`,
    headers: useRequestHeaders(),
    query: { languageCode: locale },
    default: () => [],
    enabled: promotionsEnabled,
  });

  const { data: offers } = answer;
  const hasPassed = answerExpiry(() => (offers() ?? []).map(({ validUntil }) => validUntil), answer);
  const holding = computed(() =>
    promotionsEnabled() ? (offers() ?? []).filter(({ validUntil }) => !hasPassed(validUntil)) : [],
  );

  const rows = computed(() =>
    isWholesale(toValue(productId))
      ? holding().map((offer) => ({
          ...offer,
          standing: 'TERMS' as const,
          price: null,
          priorPrice: null,
          announcedDiscountPercent: null,
          pricePerUnit: null,
        }))
      : holding(),
  );

  const specific = computed(() => rows().filter((o) => o.relation !== 'ORDER'));
  const storeWide = computed(() => rows().filter((o) => o.relation === 'ORDER'));

  /** The header counts what the card lists open. */
  const openCount = computed(() => specific().length || storeWide().length);

  return { rows, specific, storeWide, openCount };
}
