import { computed, signal } from '@angular/core';
import { useDebounceFn } from '@core/browser';
import { useI18n } from '@core/i18n';
import { watch } from '@core/reactivity';
import { navigateTo } from '@core/routing/navigation';
import { useRoute } from '@core/routing/router';
import type {
  BlogPostMeiliSearchResponse,
  BlogPostMeiliSearchResult,
  ProductMeiliSearchResponse,
  ProductMeiliSearchResult,
} from '@shared/openapi/types.gen';
import type { SearchResult } from '@shared/types/search';
import { useApi } from './use-api';
import { useSearchClickTracking } from './use-search-click-tracking';
import { useStoreFeature } from './use-store-feature';

export type SearchTab = 'products' | 'guides';

/**
 * Everything the search page does that is not its drawing. The URL is the
 * state (`?query=`, `?tab=`, `?page=`), so a search can be shared, reloaded
 * and walked back. Products and guides are two searches, each paged on its
 * own (`/api/products/search`, `/api/search/blog-posts`): one request for
 * both made the guides follow whatever page of products was open. Both run
 * on either tab, for the counts on the tabs.
 *
 * The open tab is the one the URL names (`?tab=products` / `?tab=guides`, a
 * choice or a page link). With none (a search from a field, a shared link)
 * it is the tab with results: the products if there are any, else the
 * guides if there are any, so a word only articles hold does not open on «no
 * results». What each
 * search asks for follows only the tab the URL names, never the counts, so
 * the page opens on the right tab from its first two requests: with no tab
 * named the guides search asks for a full page, of which the products tab
 * shows the first `asideGuides`; on a named products tab it asks for those
 * alone.
 *
 * The page applies to the open list. A URL with no tab pages the products
 * (the links from before the tabs); when it opens the guides by their
 * results, it shows their first page, which is what the guides search
 * fetched, so the list, its pagination and its next link agree with no
 * second request.
 *
 * An open tab with nothing to show is one of two cases: the tab is empty
 * while the other has results (`emptyTab`: offer the other tab), or the tab
 * has results but not on this page (`emptyPage`, an old or edited link:
 * offer its first page).
 *
 * Shared by every drawing of the page (`components/storefront/search-page.ts`
 * and the tenants' own). Call it in a body's `asyncSetup`, before the first
 * `await`.
 */
export async function useStorefrontSearch(options: { asideGuides: number }) {
  const { locale } = useI18n();
  const route = useRoute();
  const { trackResultClick } = useSearchClickTracking();
  // Without the blog plan there are no guides: no tab and no request
  // (Django answers 404 for the blog search).
  const blogEnabled = useStoreFeature('blog');

  const firstOf = (value: unknown): string =>
    typeof value === 'string' ? value : Array.isArray(value) && typeof value[0] === 'string' ? value[0] : '';

  const query = computed(() => firstOf(route.query.query).trim());
  /** The tab the URL names, if it names one the store has. */
  const namedTab = computed<SearchTab | null>(() => {
    const value = firstOf(route.query.tab);
    if (value === 'products') return 'products';
    return value === 'guides' && blogEnabled() ? 'guides' : null;
  });
  /** The page the URL asks for; `page` is the open list's. */
  const requestedPage = computed(() => Math.max(1, Number(firstOf(route.query.page)) || 1));
  const limit = signal(12);
  const offset = computed(() => (requestedPage() - 1) * limit());

  /**
   * The URL for a state change; `page` drops back to the first unless given.
   * The tab is kept only where the URL named it or the change names it, so a
   * new query opens again on the tab with results.
   */
  function stateQuery(change: { query?: string; tab?: SearchTab; page?: number }) {
    const next = { query: change.query ?? query(), tab: change.tab ?? namedTab(), page: change.page ?? 1 };
    return {
      ...(next.query ? { query: next.query } : {}),
      ...(next.tab ? { tab: next.tab } : {}),
      ...(next.page > 1 ? { page: String(next.page) } : {}),
    };
  }

  // The field types freely; the URL — and the searches — follow a beat
  // later, replacing the entry rather than stacking one per keystroke.
  const draft = signal(query());
  watch(query, (value) => {
    if (value !== draft().trim()) draft.set(value);
  });
  const commitDraft = useDebounceFn(() => {
    if (draft().trim() === query()) return;
    navigateTo({ query: stateQuery({ query: draft().trim() }) }, { replace: true });
  }, 300);

  function search(value: string) {
    draft.set(value);
    navigateTo({ query: stateQuery({ query: value }) });
  }

  const hasQuery = computed(() => query().length > 0);

  // Each search runs only with something to search for: an empty query
  // would list the whole catalogue.
  const productsOffset = computed(() => (namedTab() === 'guides' ? 0 : offset()));
  const guidesLimit = computed(() => (namedTab() === 'products' ? options.asideGuides : limit()));
  const guidesOffset = computed(() => (namedTab() === 'guides' ? offset() : 0));
  const [{ data: products, status: productsStatus }, { data: guides, status: guidesStatus }] = await Promise.all([
    useApi<ProductMeiliSearchResponse>('/api/products/search', {
      query: { query, languageCode: locale, limit, offset: productsOffset, facets: 'category' },
      enabled: hasQuery,
    }),
    useApi<BlogPostMeiliSearchResponse>('/api/search/blog-posts', {
      query: { query, languageCode: locale, limit: guidesLimit, offset: guidesOffset },
      enabled: () => hasQuery() && blogEnabled(),
    }),
  ]);

  const productCount = computed(() => products()?.estimatedTotalHits ?? 0);
  const guideCount = computed(() => (blogEnabled() ? (guides()?.estimatedTotalHits ?? 0) : 0));
  /** The open tab: the one the URL names, else the one with results, the products first. */
  const tab = computed<SearchTab>(
    () => namedTab() ?? (productCount() === 0 && guideCount() > 0 ? 'guides' : 'products'),
  );
  /** Nothing in any list the page searched: the one case for «no results». */
  const noResults = computed(() => productCount() === 0 && guideCount() === 0);
  /** The guides beside the products, at most `asideGuides` of them. */
  const asideGuides = computed(() => (guides()?.results ?? []).slice(0, options.asideGuides));
  /** The open list's page: the first of the guides when the results, not the URL, opened them. */
  const page = computed(() => (namedTab() === null && tab() === 'guides' ? 1 : requestedPage()));
  const openCount = computed(() => (tab() === 'guides' ? guideCount() : productCount()));
  /** What the open tab shows on this page. */
  const openResults = computed<SearchResult[]>(
    () => (tab() === 'guides' ? guides()?.results : products()?.results) ?? [],
  );
  const pending = computed(() => (tab() === 'guides' ? guidesStatus : productsStatus)() === 'pending');
  /**
   * The open tab has nothing while the other has results, so the other is
   * the one to offer. Its count is positive by construction, and the guides
   * count only with the blog on.
   */
  const emptyTab = computed(() => !noResults() && openCount() === 0);
  const otherTab = computed<SearchTab>(() => (tab() === 'products' ? 'guides' : 'products'));
  /** The open tab has results, none of them on this page. */
  const emptyPage = computed(() => openCount() > 0 && !pending() && openResults().length === 0);
  // The engine widened the query when nothing matched it: say so, the
  // results are not the ones that were asked for.
  const relaxedQuery = computed(() => (tab() === 'guides' ? guides : products)()?.relaxedQuery ?? null);

  function selectTab(value: string | number) {
    navigateTo({ query: stateQuery({ tab: value === 'guides' ? 'guides' : 'products' }) });
  }

  /** A link to the page in another state, e.g. another query or page. */
  const linkTo = (change: Parameters<typeof stateQuery>[0]) => ({ path: route.path, query: stateQuery(change) });
  // A page of a list names its tab: page 2 is a page of the list that is open.
  const pageLink = (target: number) => linkTo({ page: target, tab: tab() });

  function changeLimit(value: unknown) {
    const next = Number(value);
    if (!Number.isFinite(next) || next <= 0) return;
    limit.set(next);
    navigateTo({ query: stateQuery({}) }, { replace: true });
  }

  function onProductClick(product: ProductMeiliSearchResult, index: number) {
    trackResultClick({
      queryId: products()?.queryId,
      resultId: product.master,
      resultType: 'product',
      position: productsOffset() + index,
    });
  }

  function onGuideClick(post: BlogPostMeiliSearchResult, index: number) {
    trackResultClick({
      queryId: guides()?.queryId,
      resultId: post.master,
      resultType: 'blog_post',
      position: guidesOffset() + index,
    });
  }

  return {
    blogEnabled,
    query,
    tab,
    page,
    limit,
    draft,
    commitDraft,
    search,
    linkTo,
    hasQuery,
    products,
    productsOffset,
    guides,
    productCount,
    guideCount,
    openCount,
    openResults,
    noResults,
    emptyTab,
    otherTab,
    emptyPage,
    asideGuides,
    pending,
    relaxedQuery,
    selectTab,
    pageLink,
    changeLimit,
    onProductClick,
    onGuideClick,
  };
}
