import { Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { useHead } from '@core/head';
import { TranslatedText } from '@core/translated-text';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiEmpty } from '@ui/empty/empty';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiSelect } from '@ui/select/select';
import { UiTabs } from '@ui/tabs/tabs';
import type { TrendingSearchResponse } from '@shared/openapi/types.gen';
import { ProductCard } from '@app/components/product/card';
import { ProductCardSkeleton } from '@app/components/product/card-skeleton';
import { ProductsPagination } from '@app/components/products/pagination';
import { SearchGuideCard } from '@app/components/search/guide-card';
import { useLazyApi } from '@app/composables/use-api';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { usePageAnchor } from '@app/composables/use-page-anchor';
import { useSearchPage } from '@app/composables/use-search-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './search.i18n';

/**
 * The search page's anchor (`PAGE_ANCHORS`): one big field, what others search for under it, then
 * the products found — with the guides that match beside them — or the
 * guides alone on their own tab. The searches and the URL state are the
 * page's (`useSearchPage`).
 */
@Component({
  selector: 'app-storefront-search',
  imports: [
    ProductCard,
    ProductCardSkeleton,
    ProductsPagination,
    SearchGuideCard,
    TranslatedText,
    UiBadge,
    UiButton,
    UiContainer,
    UiEmpty,
    UiIcon,
    UiInput,
    UiPrimitive,
    UiSelect,
    UiSlot,
    UiTabs,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './search.html',
})
export class StorefrontSearch {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly String = String;
  protected readonly countTo = countTo;
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Search', MESSAGES);
  protected readonly pageAnchor = usePageAnchor();
  protected readonly searchPage = useSearchPage();

  private readonly trending = useLazyApi<TrendingSearchResponse>('/api/search/trending', {
    query: { languageCode: this.i18n.locale, contentType: 'product', limit: 4 },
  });

  protected readonly trendingQueries = computed(() =>
    (this.trending.data()?.results ?? []).map((result) => result.query),
  );

  protected readonly tabItems = computed(() => [
    { value: 'products', label: this.i18n.t('tabs.products'), badge: this.searchPage.productCount() },
    ...(this.searchPage.blogEnabled()
      ? [{ value: 'guides', label: this.i18n.t('tabs.guides'), badge: this.searchPage.guideCount() }]
      : []),
  ]);

  protected readonly limitOptions = computed(() =>
    [12, 24, 48].map((value) => ({ label: this.i18n.t('per_page', { n: value }), value })),
  );

  private readonly listElement = viewChild('listElementRef', { read: ElementRef<HTMLElement> });

  constructor() {
    useHead({
      title: () =>
        this.searchPage.query() ? this.i18n.t('title_query', { query: this.searchPage.query() }) : this.i18n.t('title'),
    });
    useItemListTracking(
      () => 'search_results',
      () => 'Search results',
      () => this.searchPage.products()?.results ?? [],
      () => this.searchPage.productsOffset(),
      this.listElement,
    );
  }
}
