import { Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { useEventListener } from '@core/browser';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { useHead } from '@core/head';
import { onMounted } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiKbd } from '@ui/kbd/kbd';
import { UiPagination } from '@ui/pagination/pagination';
import { UiSelectMenu } from '@ui/select-menu/select-menu';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiTabs } from '@ui/tabs/tabs';
import { PageTrail } from '@app/components/page/trail';
import { WebsideSearchResult } from '@app/components/variants/webside/search/result';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { usePageAnchor } from '@app/composables/use-page-anchor';
import { useSearchPage } from '@app/composables/use-search-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { WebsideStorefrontSearchTrail } from './search-trail';
import { MESSAGES } from './search.i18n';

// Webside's drawing of the search page's anchor (`PAGE_ANCHORS`), its
@Component({
  selector: 'app-webside-storefront-search',
  imports: [
    PageTrail,
    UiAttrs,
    UiButton,
    UiCard,
    UiContainer,
    UiIcon,
    UiInput,
    UiKbd,
    UiPagination,
    UiPrimitive,
    UiSelectMenu,
    UiSkeleton,
    UiSlot,
    UiTabs,
    WebsideSearchResult,
    WebsideStorefrontSearchTrail,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './search.html',
})
export class WebsideStorefrontSearch {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;

  private readonly field = viewChild<UiInput>('fieldRef');
  private readonly listElement = viewChild('listElementRef', { read: ElementRef<HTMLElement> });

  // breadcrumb in the band of the field; the searches and the URL state are the
  // page's (`useSearchPage`), the same as the default page's.
  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Search', MESSAGES);

  protected readonly pageAnchor = usePageAnchor();
  protected readonly searchPage = useSearchPage();
  protected readonly totalPages = computed(() => Math.ceil(this.searchPage.openCount() / this.searchPage.limit()));

  protected readonly tabItems = computed(() => [
    {
      value: 'products',
      label: this.i18n.t('page.tabs.products_label'),
      badge: this.searchPage.productCount(),
    },
    ...(this.searchPage.blogEnabled()
      ? [
          {
            value: 'guides',
            label: this.i18n.t('page.tabs.blog_posts_label'),
            badge: this.searchPage.guideCount(),
          },
        ]
      : []),
  ]);

  protected readonly shortcuts = computed(() => [
    {
      key: '/',
      description: this.i18n.t('page.shortcuts.focus_search'),
    },
    {
      key: 'Escape',
      description: this.i18n.t('page.shortcuts.clear_search'),
    },
  ]);

  private readonly handleKeydown = (e: KeyboardEvent) => {
    const activeEl = document.activeElement as HTMLElement | null;
    const activeTag = activeEl?.tagName;
    const isEditable = activeEl?.isContentEditable;
    if (e.key === '/' && activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && !isEditable) {
      e.preventDefault();
      this.field()?.inputRef()?.focus();
    }
    if (e.key === 'Escape' && (activeTag === 'INPUT' || activeTag === 'TEXTAREA')) {
      this.searchPage.search('');
    }
  };

  private readonly selectItem = useItemListTracking(
    () => 'search_results',
    () => 'Search results',
    () => (this.searchPage.tab() === 'products' ? (this.searchPage.products()?.results ?? []) : []),
    () => this.searchPage.productsOffset(),
    this.listElement,
  );

  constructor() {
    useEventListener('keydown', this.handleKeydown);
    onMounted(() => this.field()?.inputRef()?.focus());
    useHead({
      title: computed(() =>
        this.searchPage.query()
          ? this.i18n.t('page.search_query', { query: this.searchPage.query() })
          : this.i18n.t('page.title'),
      ),
    });
  }

  // The open tab names the list a result came from.
  protected onResultClick(index: number) {
    const post = this.searchPage.tab() === 'guides' ? this.searchPage.guides()?.results[index] : undefined;
    const product = this.searchPage.tab() === 'products' ? this.searchPage.products()?.results[index] : undefined;
    if (post) this.searchPage.onGuideClick(post, index);
    if (product) {
      this.selectItem(index);
      this.searchPage.onProductClick(product, index);
    }
  }
}
