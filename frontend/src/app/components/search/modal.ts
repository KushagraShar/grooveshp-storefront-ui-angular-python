import { Component, computed, input, output, signal } from '@angular/core';
import type { OnInit } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { watch, writableComputed } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiCommandPalette } from '@ui/command-palette/command-palette';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiKbd } from '@ui/kbd/kbd';
import { UiModal } from '@ui/modal/modal';
import type { BlogPostMeiliSearchResult, ProductMeiliSearchResult } from '@shared/openapi/types.gen';
import type { SearchResult } from '@shared/types/search';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { useB2BPricing } from '@app/composables/use-b2b-pricing';
import { useDevice } from '@app/composables/use-device';
import { useQuickSearch } from '@app/composables/use-quick-search';
import { useSearchClickTracking } from '@app/composables/use-search-click-tracking';
import { useSearchHistory } from '@app/composables/use-search-history';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { getDisplayTitle, highlightSegments } from '@app/utils/search';
import { MESSAGES } from './modal.i18n';

const MIN_QUERY_LENGTH = 2;

const MODAL_UI = { content: 'max-w-2xl rounded-[1.25rem] max-md:rounded-none' };

/**
 * The search palette: products and guides as the shopper types, their
 * recent searches beside them, and "see all" for the full results page.
 *
 * A `ui-command-palette` in a modal. The palette's own filter is off
 * (`ignoreFilter`): the matches are the search engine's, asked for 200 ms
 * after the last keystroke and only from two characters. Before that the
 * palette offers the shopper's recent searches and what the shop is
 * searching for.
 *
 * A result opens its page (the item is a link) and reports its rank among
 * its own list. A product's category and "was" price are not shown: a
 * search hit carries neither.
 */
@Component({
  selector: 'app-search-modal',
  imports: [ImgWithFallback, ProductPricePerUnit, UiButton, UiCommandPalette, UiIcon, UiKbd, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './modal.html',
})
export class SearchModal implements OnInit {
  readonly open = input.required<boolean>();
  /** Not required: the search is set up with it before the inputs are there. */
  readonly query = input('');

  readonly openChange = output<boolean>();
  readonly queryChange = output<string>();

  protected readonly highlightSegments = highlightSegments;
  protected readonly MODAL_UI = MODAL_UI;

  protected readonly device = useDevice();
  protected readonly i18n = useStoreI18n('components/Search/Modal', MESSAGES);
  private readonly localePath = useLocalePath();
  private readonly urls = useUrls();
  private readonly history = useSearchHistory();
  private readonly searchClickTracking = useSearchClickTracking();

  protected readonly localQuery = writableComputed({
    get: () => this.query(),
    set: (value) => this.queryChange.emit(value),
  });

  protected readonly localOpen = writableComputed({
    get: () => this.open(),
    set: (value) => this.openChange.emit(value),
  });

  protected readonly quickSearch = useQuickSearch({ query: this.localQuery, open: this.localOpen });
  private readonly searching = computed(() => this.localQuery().length >= MIN_QUERY_LENGTH);

  // The lists are read off the answer; `groups` shows them only while
  // there is a query to answer.
  private readonly products = computed<ProductMeiliSearchResult[]>(
    () => this.quickSearch.searchResults()?.products?.results ?? [],
  );

  // The wholesale price of what is listed, as on the product cards. A hit
  // carries its product's id in `master`.
  private readonly b2BPricing = useB2BPricing();

  private readonly guides = computed<BlogPostMeiliSearchResult[]>(
    () => this.quickSearch.searchResults()?.blogPosts?.results ?? [],
  );

  protected readonly totalResults = computed(
    () =>
      (this.quickSearch.searchResults()?.products?.estimatedTotalHits ?? 0) +
      (this.quickSearch.searchResults()?.blogPosts?.estimatedTotalHits ?? 0),
  );

  // The engine relaxes a query that found nothing; say what it searched for.
  protected readonly relaxedQuery = computed(
    () =>
      this.quickSearch.searchResults()?.products?.relaxedQuery ??
      this.quickSearch.searchResults()?.blogPosts?.relaxedQuery ??
      null,
  );

  protected readonly groups = computed(() => {
    const result = [];

    if (this.searching()) {
      if (this.products().length) {
        result.push({
          id: 'products',
          label: this.i18n.t('groups.products'),
          ignoreFilter: true,
          items: this.products().map((product, rank) => ({
            id: `product-${product.id}`,
            label: getDisplayTitle(product),
            slot: 'product' as const,
            product,
            pricing: this.b2BPricing.pricingOf(product.master, product),
            to: this.localePath({ path: this.urls.productUrl(product.master, product.slug) }),
            onSelect: () => this.onResultClick(product, rank),
          })),
        });
      }
      if (this.guides().length) {
        result.push({
          id: 'guides',
          label: this.i18n.t('groups.guides'),
          ignoreFilter: true,
          items: this.guides().map((post, rank) => ({
            id: `guide-${post.id}`,
            label: getDisplayTitle(post),
            slot: 'guide' as const,
            to: this.localePath({ path: this.urls.blogPostUrl(post.master, post.slug) }),
            onSelect: () => this.onResultClick(post, rank),
          })),
        });
      }
    }

    if (this.history.entries().length) {
      result.push({
        id: 'recent',
        label: this.i18n.t('groups.recent'),
        ignoreFilter: true,
        items: this.history.entries().map((entry) => ({
          id: `recent-${entry}`,
          label: entry,
          icon: 'i-lucide-clock',
          onSelect: () => this.applyQuery(entry),
        })),
      });
    }

    if (!this.searching() && this.quickSearch.trending.data()?.results.length) {
      result.push({
        id: 'trending',
        label: this.i18n.t('groups.trending'),
        ignoreFilter: true,
        items: this.quickSearch.trending.data().results.map((entry) => ({
          id: `trending-${entry.query}`,
          label: entry.query,
          icon: 'i-lucide-flame',
          onSelect: () => this.applyQuery(entry.query),
        })),
      });
    }

    return result;
  });

  protected readonly failed = computed(() => this.searching() && this.quickSearch.status() === 'error');

  protected readonly noResults = computed(
    () =>
      this.searching() &&
      !!this.quickSearch.searchResults() &&
      this.quickSearch.status() === 'success' &&
      !this.products().length &&
      !this.guides().length,
  );

  // What the palette says about the search itself, when it has something to say.
  protected readonly statusLine = computed(() =>
    this.failed() ? this.i18n.t('error') : this.noResults() ? this.i18n.t('no_results') : null,
  );

  // Enter goes to the results page — unless the shopper has chosen a row
  // themselves, with the arrow keys or the pointer. The palette highlights
  // its first row on its own, so a bare Enter would open whatever happens to
  // be first (or a recent search, while the results are still on their way)
  // instead of searching for what was typed.
  private readonly rowChosen = signal(false);

  constructor() {
    watch(
      this.products,
      (hits) => {
        this.b2BPricing.register(hits.map((hit) => hit.master));
      },
      { immediate: true },
    );
    // What is on screen answers the query in the field, or nothing: the
    // moment the field changes, the request in flight is aborted and its
    // results (rows, count, the "showing results for" notice, the ranks and
    // query id a click reports) are dropped. The request itself waits for the
    // shopper to pause, so typing never lists the previous query's rows.
    watch(this.localQuery, () => this.quickSearch.clear());
    watch(this.quickSearch.debouncedQuery, (next) => {
      if (next && next.length >= MIN_QUERY_LENGTH) this.quickSearch.execute();
    });
    watch(this.localQuery, () => {
      this.rowChosen.set(false);
    });
  }

  ngOnInit() {
    // Open on a query the parent already holds (the search page's own field).
    if (this.searching()) this.quickSearch.execute();
  }

  private close() {
    this.localOpen.set(false);
  }

  private applyQuery(query: string) {
    this.queryChange.emit(query);
  }

  private onResultClick(result: SearchResult, rank: number) {
    const isProduct = result.contentType === 'product';
    this.history.add(this.localQuery());
    this.searchClickTracking.trackResultClick({
      queryId: isProduct
        ? this.quickSearch.searchResults()?.products?.queryId
        : this.quickSearch.searchResults()?.blogPosts?.queryId,
      resultId: result.master,
      resultType: isProduct ? 'product' : 'blog_post',
      position: rank,
    });
    this.close();
  }

  protected goToSearchPage() {
    if (!this.localQuery()) return;
    this.history.add(this.localQuery());
    this.quickSearch.goToSearchPage(this.localQuery());
    this.close();
  }

  protected readonly onPaletteKeydown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      this.rowChosen.set(true);
      return;
    }
    if (event.key !== 'Enter' || event.isComposing || this.rowChosen() || !this.localQuery().trim()) return;
    event.preventDefault();
    event.stopPropagation();
    this.goToSearchPage();
  };

  protected onPalettePointerMove(event: PointerEvent) {
    if ((event.target as HTMLElement | null)?.closest('[role="option"]')) this.rowChosen.set(true);
  }
}
