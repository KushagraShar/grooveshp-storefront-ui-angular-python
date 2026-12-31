import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useI18n, useLocalePath } from '@core/i18n';
import type { ProductCard } from '@shared/openapi/types.gen';
import { useTenantStore } from '@app/stores/tenant';
import { lowStockLeft } from '@app/utils/stock';
import { extractTranslated } from '@app/utils/translate';
import { resolvePart } from '@app/utils/variant-registry';
import type { DesignPartInput } from '@app/utils/variant-registry';
import { useShopperPrice } from './use-shopper-price';
import { useStoreFeature } from './use-store-feature';
import { useUrls } from './use-urls';

/**
 * What a spotlighted product shows, whatever its look (`Product/Spotlight`
 * and `Product/SpotlightBold`): its name and page, the shopper's price with an
 * announced reduction's prior price, its stock, and the store's own way to buy
 * it (`resolvePart`): the add-to-cart button, or the restock alert (alerts on)
 * when it is sold out. The store's `cart` feature and `showAddToCart` decide
 * the button.
 */
export function useProductSpotlight(
  product: Signal<ProductCard>,
  showAddToCart: () => boolean,
  texts: { label: () => string; name: (name: string) => string },
) {
  const { locale } = useI18n();
  const localePath = useLocalePath();
  const { productUrl } = useUrls();
  const tenantStore = useTenantStore();
  const cartEnabled = useStoreFeature('cart');
  const productAlertsEnabled = useStoreFeature('productAlerts');

  const productId = computed(() => product().id);

  const { displayFinalPrice, wasPrice, announcement, perUnit } = useShopperPrice(productId, product);

  const name = computed(() => extractTranslated(product(), 'name', locale()) ?? '');
  const to = computed(() => localePath({ path: productUrl(product().id, product().slug) }));
  const soldOut = computed(() => (product().stock ?? 0) <= 0);
  const lowStockCount = computed(() => lowStockLeft(product()));

  const partInput = computed<DesignPartInput>(() => ({
    product: product(),
    name: name(),
    addToCartLabel: texts.label(),
    addToCartName: texts.name(name()),
  }));

  const buy = computed(() => {
    if (soldOut()) {
      return productAlertsEnabled() ? resolvePart('product_restock_alert', tenantStore.schemaName()) : null;
    }
    return cartEnabled() && showAddToCart() ? resolvePart('product_add_to_cart', tenantStore.schemaName()) : null;
  });

  return { name, to, soldOut, lowStockCount, displayFinalPrice, wasPrice, announcement, perUnit, partInput, buy };
}
