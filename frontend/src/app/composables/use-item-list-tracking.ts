import { signal } from '@angular/core';
import { unrefElement } from '@core/browser';
import type { ElementTarget } from '@core/browser';
import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';
import { useI18n } from '@core/i18n';
import { watch } from '@core/reactivity';
import type { Product, ProductCard, ProductMeiliSearchResult } from '@shared/openapi/types.gen';
import { ga4ItemFromProduct } from '@app/utils/checkout-analytics';
import { useGA4 } from './use-ga4';
import { useListVisibility } from './use-list-visibility';
import { useTrackingSection } from './use-promotion-tracking';
import type { RecentlyViewedProduct } from './use-recently-viewed';

const SELECT_PRODUCT: ContextKey<(id: number) => void> = Symbol('select-product');

type ListProduct = Product | ProductCard | ProductMeiliSearchResult | RecentlyViewedProduct;

/**
 * One list owns the impression and the order, including cards a design draws its own way (`resolvePart`).
 * `offset` is how many products earlier pages hold, so an item's index is its place in the whole list.
 * It is read when the products change: while the next page loads, the cards on screen are still
 * the last page's, and so are their places.
 */
export function useItemListTracking(
  id: () => string | undefined,
  name: () => string,
  products: () => readonly ListProduct[],
  offset: () => number,
  listElement: ElementTarget,
) {
  const section = useTrackingSection();
  const { locale } = useI18n();
  const ga4 = useGA4();
  const context = () => ({ item_list_id: section?.().section.id ?? id(), item_list_name: name() });
  const shownOffset = signal(offset());

  function item(product: ListProduct, index: number) {
    // Meilisearch's id identifies a translation. The card links to its master.
    const source = 'master' in product ? { ...product, id: product.master } : product;
    return {
      ...ga4ItemFromProduct(source, locale(), { name: 'name' in product ? product.name : undefined }),
      index: shownOffset() + index,
    };
  }

  function selectItem(index: number) {
    const product = products()[index];
    if (product) ga4.trackSelectItem({ ...context(), items: [item(product, index)] });
  }

  provideContext(SELECT_PRODUCT, (id) => {
    selectItem(products().findIndex((product) => product.id === id));
  });

  const viewed = signal(false);
  // Another page, sort or search keeps the list mounted: its new products are a new impression.
  watch(
    () =>
      products()
        .map((product) => product.id)
        .join(),
    () => {
      shownOffset.set(offset());
      viewed.set(false);
    },
  );
  // From consent on, a list already on screen included.
  useListVisibility(
    () => {
      const element = unrefElement(listElement);
      return ga4.canTrack() && !viewed() && element instanceof HTMLElement && products().length ? element : undefined;
    },
    () => {
      ga4.trackViewItemList({ ...context(), items: products().map((product, index) => item(product, index)) });
      viewed.set(true);
    },
  );
  return selectItem;
}

export function useProductSelection() {
  return injectContext(SELECT_PRODUCT, undefined);
}
