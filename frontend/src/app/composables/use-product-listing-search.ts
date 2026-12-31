import { computed } from '@angular/core';
import { useApp, useState } from '@core/app-context';
import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import type { ProductMeiliSearchResponse } from '@shared/openapi/types.gen';
import { scopedCategories } from '@app/utils/product-filters';
import { useApi } from './use-api';
import { useListPage } from './use-list-page';
import { useProductFilters } from './use-product-filters';

/**
 * The one search a product listing makes per render: its page of products
 * AND every count and range the filter column draws (`sidebarFacets`:
 * category, brand and attribute-value counts, the price, likes and views
 * ranges).
 *
 * The listing, the filter controls, the chips and the page's structured
 * data all read it. They call this composable with the same scope, so
 * they ask the same question and share its one request: a reader that
 * arrives while it is in flight joins it, one that arrives after takes
 * the render's answer (`serverRenderCachedData`).
 *
 * No `key` of its own: the default one is made of the address and the query, so
 * an answer belongs to the question it was asked for. Under one key for every
 * page and filter, `dedupe: 'defer'` would drop a changed query while the older
 * request is in flight, and page 1's address would show page 2's products.
 *
 * The page and the items per page are state of the listing, not of one
 * reader, so they live here: the sidebar's request must carry the same
 * `limit` and `offset` as the listing's, or the two would be two keys'
 * worth of options.
 */

/** Matches the toolbar's default. */
const DEFAULT_LIMIT = 12;

/**
 * Facets the filter column draws. `category`, `brand` and the three stat
 * facets are answered the sidebar's way by `sidebarFacets`.
 */
const SIDEBAR_FACETS = 'category,brand,attribute_values,effective_price,likes_count,view_count';

export function useProductListingSearch(categoryId: MaybeSignal<number | undefined>) {
  const { $i18n } = useApp();
  const locale = computed(() => $i18n.locale());
  const { filters, hasActiveFilters } = useProductFilters();

  const limit = useState<number>('product-listing-limit', () => DEFAULT_LIMIT);
  // The URL is the single source of truth for the page; `hasActiveFilters`
  // includes every filter plus a non-default sort (`countListingFilters`).
  const page = useListPage(hasActiveFilters);
  const offset = computed(() => (page() - 1) * limit());

  // The page's own category (when on a category page) unioned with the
  // URL's category filter, as the comma-joined string the API expects.
  const categories = computed(() => {
    const scoped = scopedCategories(filters().categories, toValue(categoryId));
    return scoped.length > 0 ? scoped.join(',') : undefined;
  });

  const request = useApi<ProductMeiliSearchResponse>('/api/products/search', {
    query: {
      query: computed(() => filters().search || undefined),
      priceMin: computed(() => filters().priceMin),
      priceMax: computed(() => filters().priceMax),
      likesMin: computed(() => filters().likesMin),
      viewsMin: computed(() => filters().viewsMin),
      categories,
      attributeValues: computed(() =>
        filters().attributeValues.length > 0 ? filters().attributeValues.join(',') : undefined,
      ),
      brands: computed(() => (filters().brands.length > 0 ? filters().brands.join(',') : undefined)),
      inStock: computed(() => filters().inStock || undefined),
      onOffer: computed(() => filters().onOffer || undefined),
      sort: computed(() => filters().sort),
      languageCode: locale,
      limit,
      offset,
      facets: SIDEBAR_FACETS,
      sidebarFacets: true,
      // The category page's own category: it scopes the price range
      // and is not a filter (`categories` carries that).
      scopeCategory: computed(() => toValue(categoryId)),
    },
    // A later reader joins the request in flight instead of cancelling it.
    dedupe: 'defer',
  });

  // While a new question is out, `data` still holds the last answer: the
  // filter column keeps its counts and the toolbar its total, but its products
  // are another page's, so the list has none until its own arrive.
  const products = computed(() => (request.status() === 'pending' ? undefined : request.data()));

  return { request, products, limit, page, offset };
}
