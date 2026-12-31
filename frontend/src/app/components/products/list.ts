import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { asyncSetup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiTransitionGroup } from '@core/transition';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiEmpty } from '@ui/empty/empty';
import { ProductCard } from '@app/components/product/card';
import { ProductCardSkeleton } from '@app/components/product/card-skeleton';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { useProductListing } from '@app/composables/use-product-listing';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { CLEARED_FILTERS } from '@app/utils/product-filters';
import { MESSAGES } from './list.i18n';
import { ProductsPagination } from './pagination';
import { ProductsToolbar } from './toolbar';

/**
 * One grid definition for the results and for the skeletons that stand
 * in for them. Two copies drifted apart and the page jumped by a row
 * when the products arrived.
 */
const GRID_CLASS = `
  grid grid-cols-2 gap-3.5
  lg:grid-cols-3 lg:gap-7
`;

@Component({
  selector: 'app-products-list',
  imports: [ProductCard, ProductCardSkeleton, ProductsPagination, ProductsToolbar, UiAttrs, UiEmpty, UiTransitionGroup],
  host: { 'data-host': '' },
  providers: [ContextNode],
  styleUrl: './list.css',
  templateUrl: './list.html',
})
export class ProductsList {
  // ``categoryId`` scopes the listing to one category when this component
  // is rendered on a category landing page (products/category/[id]/[slug]).
  // It is the PAGE context, not a URL filter — the category lives in the
  // route path, not ``?category=`` — so `useProductListing` merges it into the
  // search query rather than going through useProductFilters()'s URL state. On
  // the plain /products page the input is absent and the listing is filter-driven.
  readonly categoryId = input<number>();

  /** The narrow-screen filter drawer. */
  readonly toggleFilters = output<void>();

  /** How many products match, for the drawer's "Show N products". */
  readonly totalResultsChange = output<number>();

  readonly rootAttrs = input<RootAttrs>();

  protected readonly countTo = countTo;
  protected readonly CLEARED_FILTERS = CLEARED_FILTERS;
  protected readonly GRID_CLASS = GRID_CLASS;

  private readonly listElement = viewChild('listElementRef', { read: ElementRef<HTMLElement> });

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Products/List', MESSAGES);
    const {
      filters,
      updateFilters,
      hasActiveFilters,
      products,
      status,
      productGridRef,
      emptyStateDescription,
      limit,
      page,
      totalResults,
      showPagination,
      loadingGridStyle,
      pageLink,
      handlePageChange,
      handleSortChange,
      handleItemsPerPageChange,
    } = await useProductListing({ categoryId: () => this.categoryId() });
    scope(() => watch(totalResults, (total) => this.totalResultsChange.emit(total), { immediate: true }));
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
      filters,
      updateFilters,
      hasActiveFilters,
      products,
      status,
      productGridRef,
      emptyStateDescription,
      limit,
      page,
      totalResults,
      showPagination,
      loadingGridStyle,
      pageLink,
      handlePageChange,
      handleSortChange,
      handleItemsPerPageChange,
    };
  });
}
