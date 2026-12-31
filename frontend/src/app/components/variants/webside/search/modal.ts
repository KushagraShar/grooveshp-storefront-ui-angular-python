import { Component, computed, input, output, signal } from '@angular/core';
import type { OnInit } from '@angular/core';
import { countTo } from '@core/collections';
import { watch, writableComputed } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { defineShortcuts } from '@ui/core/shortcuts';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiKbd } from '@ui/kbd/kbd';
import { UiModal } from '@ui/modal/modal';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { BlogPostMeiliSearchResult, ProductMeiliSearchResult } from '@shared/openapi/types.gen';
import type { SearchResult } from '@shared/types/search';
import { useDevice } from '@app/composables/use-device';
import { useQuickSearch } from '@app/composables/use-quick-search';
import { useSearchClickTracking } from '@app/composables/use-search-click-tracking';
import { useSearchHistory } from '@app/composables/use-search-history';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './modal.i18n';
import { WebsideSearchResult } from './result';

@Component({
  selector: 'app-webside-search-modal',
  imports: [UiButton, UiIcon, UiInput, UiKbd, UiModal, UiSkeleton, UiSlot, WebsideSearchResult],
  host: { 'data-host': '' },
  templateUrl: './modal.html',
})
export class WebsideSearchModal implements OnInit {
  readonly open = input.required<boolean>();
  /** Not required: the search is set up with it before the inputs are there. */
  readonly query = input('');

  readonly openChange = output<boolean>();
  readonly queryChange = output<string>();

  protected readonly countTo = countTo;

  protected readonly device = useDevice();
  protected readonly i18n = useStoreI18n('components/variants/webside/Search/Modal', MESSAGES);
  protected readonly history = useSearchHistory();

  protected readonly localQuery = writableComputed({
    get: () => this.query(),
    set: (value) => this.queryChange.emit(value),
  });

  protected readonly localOpen = writableComputed({
    get: () => this.open(),
    set: (value) => this.openChange.emit(value),
  });

  protected readonly quickSearch = useQuickSearch({ query: this.localQuery, open: this.localOpen });
  protected readonly activeResultIndex = signal(-1);

  private readonly allLoadedResults = signal<{
    products: ProductMeiliSearchResult[];
    blogPosts: BlogPostMeiliSearchResult[];
  }>({
    products: [],
    blogPosts: [],
  });

  protected readonly activeTab = signal<'all' | 'products' | 'blogPosts'>('all');

  // Without the blog the search has no posts to show: no Blog tab.
  protected readonly blogEnabled = useStoreFeature('blog');

  protected readonly filteredResults = computed(() => {
    if (!this.allLoadedResults()) return [];

    const products = this.allLoadedResults().products;
    const blogPosts = this.allLoadedResults().blogPosts;

    if (this.activeTab() === 'products') {
      return products;
    } else if (this.activeTab() === 'blogPosts') {
      return blogPosts;
    }

    return [...products, ...blogPosts];
  });

  protected readonly totalResults = computed(() => {
    if (!this.quickSearch.searchResults()) return 0;

    const productsTotal = this.quickSearch.searchResults()!.products?.estimatedTotalHits || 0;
    const blogPostsTotal = this.quickSearch.searchResults()!.blogPosts?.estimatedTotalHits || 0;

    if (this.activeTab() === 'products') return productsTotal;
    if (this.activeTab() === 'blogPosts') return blogPostsTotal;

    return productsTotal + blogPostsTotal;
  });

  protected readonly relaxedQuery = computed(() => {
    const products = this.quickSearch.searchResults()?.products?.relaxedQuery ?? null;
    const blogPosts = this.quickSearch.searchResults()?.blogPosts?.relaxedQuery ?? null;
    if (this.activeTab() === 'products') return products;
    if (this.activeTab() === 'blogPosts') return blogPosts;
    return products ?? blogPosts;
  });

  private readonly searchClickTracking = useSearchClickTracking();

  constructor() {
    defineShortcuts({
      enter: {
        usingInput: 'queryInput',
        handler: () => this.goToSearchPage(),
      },
      arrowdown: {
        usingInput: 'queryInput',
        handler: () => this.selectNextResult(),
      },
      arrowup: {
        usingInput: 'queryInput',
        handler: () => this.selectPrevResult(),
      },
      escape: {
        handler: () => this.close(),
      },
    });
    watch(this.quickSearch.debouncedQuery, (newQuery) => {
      this.activeResultIndex.set(-1);
      if (newQuery && newQuery.length >= 2) {
        this.quickSearch.offset.set(0);
        this.allLoadedResults.set({ products: [], blogPosts: [] });
        this.quickSearch.execute();
      } else {
        this.allLoadedResults.set({ products: [], blogPosts: [] });
      }
    });
    watch(
      this.quickSearch.searchResults,
      (newResults) => {
        if (!newResults) return;

        if (this.quickSearch.offset() === 0) {
          this.allLoadedResults.set({
            products: newResults.products?.results || [],
            blogPosts: newResults.blogPosts?.results || [],
          });
        } else {
          this.allLoadedResults.set({
            products: [...this.allLoadedResults().products, ...(newResults.products?.results || [])],
            blogPosts: [...this.allLoadedResults().blogPosts, ...(newResults.blogPosts?.results || [])],
          });
        }
      },
      { deep: true },
    );
  }

  ngOnInit() {
    // Execute initial search if query is provided (e.g., from URL or parent component)
    if (this.localQuery() && this.localQuery().length >= 2) {
      this.allLoadedResults.set({ products: [], blogPosts: [] });
      this.quickSearch.execute();
    }
  }

  protected applyQuery(query: string) {
    this.queryChange.emit(query);
  }

  protected onResultClick(result: SearchResult, displayIndex: number) {
    const isProduct = result.contentType === 'product';
    // On the "all" tab products render first, so a blog post's rank
    // within its own list is the display index minus the product count.
    const position =
      this.activeTab() === 'all' && !isProduct ? displayIndex - this.allLoadedResults().products.length : displayIndex;
    this.searchClickTracking.trackResultClick({
      queryId: isProduct
        ? this.quickSearch.searchResults()?.products?.queryId
        : this.quickSearch.searchResults()?.blogPosts?.queryId,
      resultId: result.master,
      resultType: isProduct ? 'product' : 'blog_post',
      position,
    });
    this.close();
  }

  protected close() {
    this.localOpen.set(false);
    this.activeResultIndex.set(-1);
  }

  private selectNextResult() {
    const max = this.filteredResults().length - 1;
    this.activeResultIndex.set(this.activeResultIndex() < max ? this.activeResultIndex() + 1 : 0);
  }

  private selectPrevResult() {
    const max = this.filteredResults().length - 1;
    this.activeResultIndex.set(this.activeResultIndex() > 0 ? this.activeResultIndex() - 1 : max);
  }

  protected goToSearchPage() {
    if (this.localQuery()) {
      this.history.add(this.localQuery());
      this.quickSearch.goToSearchPage(this.localQuery());
      this.localOpen.set(false);
    }
  }

  protected loadMore() {
    this.quickSearch.offset.update((current) => current + this.quickSearch.limit);
    this.quickSearch.execute();
  }
}
