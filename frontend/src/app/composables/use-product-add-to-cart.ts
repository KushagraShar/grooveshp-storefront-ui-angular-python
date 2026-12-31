import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useMounted } from '@core/browser';
import { useI18n } from '@core/i18n';
import { useCartStore } from '@app/stores/cart';
import type { CardProduct } from '@app/types/product';
import { extractTranslated } from '@app/utils/translate';
import { useAddToCart } from './use-add-to-cart';
import { useCartAddedAnnouncement } from './use-cart-added-announcement';

/**
 * An add-to-cart control apart from its drawing, the one every design's buy
 * button (`Button/Product/AddToCart` and the tenants' own) and a section's
 * button (`PageSection/Action/AddToCart`) share: the product's name, whether
 * another `quantity` of it can be bought, and the click (`useAddToCart`), announced as every add
 * is (`useCartAddedAnnouncement`).
 *
 * A product the cart has a line of is judged by that line alone, by what Django
 * says this cart can have (`availableQuantity`); any other by its own `active`
 * and `stock`, all there is to go by.
 *
 * The cart counts only once the button has mounted: the page is rendered
 * without the shopper's cart, and a button that hydrates later (a section
 * reached by scrolling) with the cart at hand would otherwise start from
 * another state than its HTML.
 *
 * `t` is the drawing's, with the toast words those two name.
 */
export function useProductAddToCart(options: {
  t: ReturnType<typeof useI18n>['t'];
  product: Signal<CardProduct>;
  quantity: Signal<number>;
}) {
  const { t, product, quantity } = options;
  const { locale } = useI18n();
  const { getCartItemByProductId } = useCartStore();
  const mounted = useMounted();

  const productName = computed(() => {
    const shown = product();
    return 'translations' in shown ? extractTranslated(shown, 'name', locale()) : shown.name;
  });

  // A search result (`ProductMeiliSearchResult`) names its product in
  // `master`; a product, in `id`.
  const productId = computed(() => {
    const shown = product();
    return 'master' in shown ? shown.master : shown.id;
  });

  const disabled = computed(() => {
    const line = mounted() && getCartItemByProductId(productId());
    if (line) return (line.quantity ?? 0) + quantity() > line.availableQuantity;
    const shown = product();
    const { stock } = shown;
    return ('active' in shown && shown.active === false) || stock === 0 || Boolean(stock && quantity() > stock);
  });

  const { announce } = useCartAddedAnnouncement({ t, product, name: productName });
  const { addToCart } = useAddToCart({ t, productId, quantity, name: productName, onAdded: announce });

  return { productName, disabled, addToCart };
}
