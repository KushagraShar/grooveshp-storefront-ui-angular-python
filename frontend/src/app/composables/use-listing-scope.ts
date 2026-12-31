import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';

/**
 * What a product listing is about, handed from the listing
 * (`components/products/browse.ts`) to the filter controls and chips inside it.
 * Each of them passes it to `useProductSearchData`, so every reader of a
 * facet asks with the same scope — and so under the same key, one
 * request between them.
 */
export interface ListingScope {
  /** The category page's own category; absent on the store-wide listing. */
  categoryId: number | undefined;
}

const LISTING_SCOPE: ContextKey<ListingScope> = Symbol('listing-scope');

export function provideListingScope(scope: ListingScope) {
  provideContext(LISTING_SCOPE, scope);
}

/** The enclosing listing's scope; outside one, the whole store. */
export function useListingScope(): ListingScope {
  return injectContext(LISTING_SCOPE, { categoryId: undefined });
}
