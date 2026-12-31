import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import { UiTransitionGroup } from '@core/transition';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiEmpty } from '@ui/empty/empty';
import { UiPagination } from '@ui/pagination/pagination';
import { WebsideProductCard } from '@app/components/variants/webside/product/card';
import { WebsideProductCardSkeleton } from '@app/components/variants/webside/product/card-skeleton';
import { useDevice } from '@app/composables/use-device';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useProductListing } from '@app/composables/use-product-listing';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './list.i18n';
import { WebsideProductsToolbar } from './toolbar';

// ``categoryId`` scopes the listing to one category when this component
@Component({
  selector: 'app-webside-products-list',
  imports: [
    UiAttrs,
    UiEmpty,
    UiPagination,
    UiTransitionGroup,
    WebsideProductCard,
    WebsideProductCardSkeleton,
    WebsideProductsToolbar,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  styleUrl: './list.css',
  templateUrl: './list.html',
})
export class WebsideProductsList {
  readonly categoryId = input<number>();

  readonly toggleFilters = output<void>();

  readonly rootAttrs = input<RootAttrs>();

  protected readonly countTo = countTo;

  private readonly listElement = viewChild('listElementRef', { read: ElementRef<HTMLElement> });

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Products/List', MESSAGES);
    const { isMobile } = useDevice();
    const { clearFilters } = useProductFilters();
    const {
      filters,
      hasActiveFilters,
      activeFilterCount,
      products,
      status,
      productGridRef,
      emptyStateDescription,
      limit,
      page,
      totalResults,
      totalPages,
      showPagination,
      loadingGridStyle,
      pageLink,
      handlePageChange,
      handleSortChange,
      handleItemsPerPageChange,
    } = await useProductListing({ categoryId: () => this.categoryId() });
    scope(() =>
      useItemListTracking(
        () => (this.categoryId() ? 'category_products' : 'products'),
        () => (this.categoryId() ? 'Category products' : 'Products'),
        () => products()?.results ?? [],
        () => (page() - 1) * limit(),
        this.listElement,
      ),
    );
    return {
      t,
      isMobile,
      clearFilters,
      productGridRef,
      filters,
      hasActiveFilters,
      activeFilterCount,
      products,
      status,
      emptyStateDescription,
      limit,
      page,
      totalResults,
      totalPages,
      showPagination,
      loadingGridStyle,
      pageLink,
      handlePageChange,
      handleSortChange,
      handleItemsPerPageChange,
    };
  });
}
