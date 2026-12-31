import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { onMounted } from '@core/lifecycle';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import type { PriceAnnouncement, ShopperPricePerUnit } from '@shared/utils/product-price';
import type { CardProduct } from '@app/types/product';
import { useB2BPricing } from './use-b2b-pricing';

type Priced = Pick<
  CardProduct,
  'finalPrice' | 'effectivePrice' | 'priorPrice' | 'announcedDiscountPercent' | 'pricePerUnit'
>;

/**
 * The price THIS shopper pays for a product on screen, the one to strike
 * through beside it, and both for one unit (`perUnit`, drawn by
 * `ProductPricePerUnit` wherever the price is).
 *
 * Wholesale price hydration is client-only: retail renders first, then
 * swaps — the cached anonymous catalogue HTML and product API responses
 * must never carry a per-customer price (see `useB2BPricing`). Call it
 * from a component's setup; the id is registered on mount. A list of
 * products registers its ids itself and prices each row with
 * `useB2BPricing`'s `pricingOf`.
 *
 * `productId` is passed apart from `product` because a search hit carries
 * the product's id in `master`, not `id`. A product that has not loaded
 * yet (`null` / `undefined`) has no price.
 */
export function useShopperPrice(
  productId: MaybeSignal<number>,
  product: MaybeSignal<Priced>,
): {
  displayFinalPrice: Signal<number>;
  wasPrice: Signal<number | undefined>;
  announcement: Signal<PriceAnnouncement | undefined>;
  perUnit: Signal<ShopperPricePerUnit | undefined>;
};
export function useShopperPrice(
  productId: MaybeSignal<number | undefined>,
  product: MaybeSignal<Priced | null | undefined>,
): {
  displayFinalPrice: Signal<number | undefined>;
  wasPrice: Signal<number | undefined>;
  announcement: Signal<PriceAnnouncement | undefined>;
  perUnit: Signal<ShopperPricePerUnit | undefined>;
};
export function useShopperPrice(
  productId: MaybeSignal<number | undefined>,
  product: MaybeSignal<Priced | null | undefined>,
) {
  const { register, pricingOf } = useB2BPricing();
  onMounted(() => {
    const id = toValue(productId);
    if (id) register(id);
  });

  const pricing = computed(() => {
    const current = toValue(product);
    return current ? pricingOf(toValue(productId), current) : undefined;
  });
  const displayFinalPrice = computed(() => pricing()?.price);
  const wasPrice = computed(() => pricing()?.wasPrice);
  const announcement = computed(() => pricing()?.announcement);
  const perUnit = computed(() => pricing()?.perUnit);

  return { displayFinalPrice, wasPrice, announcement, perUnit };
}
