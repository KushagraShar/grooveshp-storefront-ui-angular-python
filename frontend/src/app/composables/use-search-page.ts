import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';
import { useStorefrontSearch } from './use-storefront-search';

/** The search the page runs (`useStorefrontSearch`), which its anchor (`search_results`) draws. */
export type SearchPage = Awaited<ReturnType<typeof useStorefrontSearch>>;

const SEARCH_PAGE: ContextKey<SearchPage> = Symbol('search-page');

export function provideSearchPage(page: SearchPage): void {
  provideContext(SEARCH_PAGE, page);
}

/** The page's search. Drawn where no page searches, the results have none and fail. */
export function useSearchPage(): SearchPage {
  const page = injectContext(SEARCH_PAGE, undefined);
  if (!page) throw new Error('The search results were drawn on a page that runs no search');
  return page;
}
