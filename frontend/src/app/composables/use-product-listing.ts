import { computed, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { nextRender } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { navigateTo } from '@core/routing/navigation';
import { useRoute } from '@core/routing/router';
import { pageLocation, pageOfQuery } from '@app/utils/page-link';
import { useProductFilters } from './use-product-filters';
import { useProductListingSearch } from './use-product-listing-search';

/**
 * The product listing, apart from its drawing: the search the URL's
 * filters describe, one page of its products, the page and items-per-page
 * the shopper chose, the scroll that survives a change of sort or
 * density, the words for an empty result, and the shopper's favourites
 * among the products on screen.
 *
 * Shared by every drawing of the listing (`components/products/list.ts` and the
 * tenants' own), so the request and the page logic are decided once. Call it
 * from a component's setup; it registers every lifecycle hook before its one
 * `await`, like every async composable here.
 */
export async function useProductListing(options: {
  /**
   * The category a category page is about. It is the PAGE context, not a
   * URL filter (the category lives in the route path, not `?category=`),
   * so it is merged into the search query rather than going through
   * `useProductFilters()`'s URL state. Absent on the store-wide listing.
   */
  categoryId: MaybeSignal<number | undefined>;
}) {
  const route = useRoute();
  const { $i18n } = useApp();
  const t = $i18n.t.bind($i18n);
  const { filters, updateFilters, hasActiveFilters, activeFilterCount } = useProductFilters();

  // The one search of the render: this page of products and the filter
  // column's counts (see useProductListingSearch). Started here and awaited
  // last: the hooks below must be registered before the first `await`, or
  // they lose their component.
  const { request, products, limit, page } = useProductListingSearch(options.categoryId);

  // Ref to the product grid container for scroll-to-top functionality
  const productGridRef = signal<HTMLElement | null>(null);

  // Track scroll position for preservation on sort/view density changes
  const savedScrollPosition = signal<number | null>(null);
  const shouldPreserveScroll = signal(false);

  /**
   * Generate contextual empty state message based on active filters
   * Provides specific suggestions to help users find products
   */
  const emptyStateDescription = computed(() => {
    // No filters active - generic message
    if (!hasActiveFilters()) {
      return t('products.no_results.no_filters');
    }

    // Build contextual suggestions based on active filters
    const suggestions: string[] = [];

    if (filters().search) {
      suggestions.push(t('products.no_results.try_different_search'));
    }

    if (filters().priceMin !== undefined || filters().priceMax !== undefined) {
      suggestions.push(t('products.no_results.try_broader_price'));
    }

    if (filters().categories.length > 0) {
      suggestions.push(t('products.no_results.try_different_category'));
    }

    if (filters().likesMin !== undefined) {
      suggestions.push(t('products.no_results.try_lower_popularity'));
    }

    if (filters().viewsMin !== undefined) {
      suggestions.push(t('products.no_results.try_lower_views'));
    }

    if (filters().attributeValues.length > 0) {
      suggestions.push(t('products.no_results.try_different_attributes'));
    }

    if (filters().brands.length > 0) {
      suggestions.push(t('products.no_results.try_different_brands'));
    }

    if (filters().inStock || filters().onOffer) {
      suggestions.push(t('products.no_results.try_any_availability'));
    }

    // Return first suggestion or generic message
    if (suggestions.length > 0) {
      return suggestions[0];
    }

    return t('products.no_results.description');
  });

  /** The URL a page control points at, so each one is a real link. */
  const pageLink = (target: number) => pageLocation(route, target);

  // Handle page changes - update URL only
  const handlePageChange = (newPage: number) => {
    if (newPage === pageOfQuery(route.query)) return; // Already on this page

    navigateTo({
      query: pageLocation(route, newPage).query,
      replace: true, // Use replace to avoid cluttering history
    });
  };

  // Scroll to top of product grid when page changes (unless preserving scroll)
  watch(page, () => {
    if (shouldPreserveScroll()) {
      // Don't scroll on page changes when preserving scroll position
      return;
    }

    if (productGridRef()) {
      productGridRef()!.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  });

  const { data: lastAnswer, status } = request;

  // While a page loads, the grid keeps the height of the products it takes the
  // place of, whatever rows their cards had, so the page links under it stay
  // where they are. Read before the products leave the screen; the first load
  // has none, and there the skeletons are as tall as they are.
  const gridHeight = signal<number | undefined>(undefined);
  watch(status, (now) => {
    if (now === 'pending') gridHeight.set(productGridRef()?.querySelector<HTMLElement>('ol')?.offsetHeight);
  });
  const loadingGridStyle = computed(() =>
    gridHeight() ? { height: `${gridHeight()!}px`, overflow: 'hidden' } : undefined,
  );

  const totalResults = computed(() => lastAnswer()?.estimatedTotalHits || 0);
  const totalPages = computed(() => Math.ceil(totalResults() / limit()));
  // The page links stay while a page loads: the one just pressed holds the focus.
  const showPagination = computed(
    () => totalPages() > 1 && (status() === 'pending' || Boolean(products()?.results?.length)),
  );

  // Handle sort changes from Toolbar
  const handleSortChange = async (value: string) => {
    // Save current scroll position before sort change
    savedScrollPosition.set(window.scrollY);
    shouldPreserveScroll.set(true);

    await updateFilters({ sort: value });

    // Restore scroll position after DOM updates (with small delta allowed)
    await nextRender(() => {
      if (savedScrollPosition() !== null) {
        // Allow up to 100px delta as per requirements
        const targetScroll = Math.max(0, savedScrollPosition()!);
        window.scrollTo({
          top: targetScroll,
          behavior: 'instant', // Use instant to avoid jarring animation
        });

        // Reset flags after restoration
        savedScrollPosition.set(null);
        shouldPreserveScroll.set(false);
      }
    });
  };

  // Handle items per page changes from Toolbar
  const handleItemsPerPageChange = (value: number) => {
    // Save current scroll position before view density change
    savedScrollPosition.set(window.scrollY);
    shouldPreserveScroll.set(true);

    limit.set(value);
    // Reset to page 1 when changing items per page
    handlePageChange(1);

    // Restore scroll position after DOM updates (with small delta allowed)
    nextRender(() => {
      if (savedScrollPosition() !== null) {
        // Allow up to 100px delta as per requirements
        const targetScroll = Math.max(0, savedScrollPosition()!);
        window.scrollTo({
          top: targetScroll,
          behavior: 'instant', // Use instant to avoid jarring animation
        });

        // Reset flags after restoration
        savedScrollPosition.set(null);
        shouldPreserveScroll.set(false);
      }
    });
  };

  // Reset page to 1 when filters change (excluding page and sort)
  // Sort changes should preserve scroll position, not reset page
  // Use a ref to track previous filter values for accurate comparison
  const previousFilters = signal<string | null>(null);

  watch(
    () => ({
      search: filters().search,
      priceMin: filters().priceMin,
      priceMax: filters().priceMax,
      likesMin: filters().likesMin,
      viewsMin: filters().viewsMin,
      categories: filters().categories.join(','), // Convert to string for proper comparison
      attributeValues: filters().attributeValues.join(','), // Convert to string for proper comparison
      brands: filters().brands.join(','),
      inStock: filters().inStock,
      onOffer: filters().onOffer,
      // Note: sort is intentionally excluded - sort changes preserve scroll position
    }),
    (newFilters) => {
      const newFiltersStr = JSON.stringify(newFilters);

      // Initialize on first run
      if (previousFilters() === null) {
        previousFilters.set(newFiltersStr);
        return;
      }

      // Only reset if filters actually changed
      if (newFiltersStr !== previousFilters()!) {
        previousFilters.set(newFiltersStr);

        // Reset to page 1 if not already there
        if (pageOfQuery(route.query) !== 1) {
          handlePageChange(1);
        }
      }
    },
    { immediate: true },
  );

  await request;

  return {
    filters,
    updateFilters,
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
  };
}
