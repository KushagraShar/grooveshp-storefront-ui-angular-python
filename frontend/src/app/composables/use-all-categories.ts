import type { ProductCategory } from '@shared/openapi/types.gen';
import { useApi } from './use-api';
import { useStoreFeature } from './use-store-feature';

/**
 * The store's whole category list, ONE entry for every reader that needs all of
 * it: the product filters, the category path of a product, so a listing page
 * fetches and serialises it once. The menus, on every page, read their own
 * two-level cut of the same cached route (`useCategoryMenu`), so the whole list
 * is in the payload only of the pages that use it.
 *
 * No locale in the key: the response carries every translation and is
 * byte-identical whatever `X-Language` says; readers pick a name with
 * `extractTranslated`.
 *
 * The REQUEST is gated, not just the render: a store with the catalogue
 * switched off must not fetch a category list at all. The listings are gated by
 * the same flag (`shared/utils/gated-routes.ts`), so a filter never needs it
 * while it is off.
 */
export function useAllCategories() {
  const catalogueEnabled = useStoreFeature('catalogue');

  return useApi<ProductCategory[]>('/api/products/categories/all', {
    key: 'all-categories',
    dedupe: 'defer',
    enabled: catalogueEnabled,
  });
}
