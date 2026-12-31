import { Component, computed, signal } from '@angular/core';
import { countTo } from '@core/collections';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiScrollArea } from '@ui/scroll-area/scroll-area';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useListingScope } from '@app/composables/use-listing-scope';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useProductSearchData } from '@app/composables/use-product-search-data';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './category-filter.i18n';

/**
 * Category Filter Component
 *
 * Displays a searchable list of product categories with facet counts.
 * Categories with zero products are disabled but visible.
 * Uses shared data from useProductSearchData composable.
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-filters-category-filter',
  imports: [UiBadge, UiButton, UiIcon, UiInput, UiScrollArea, UiSkeleton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './category-filter.html',
})
export class WebsideProductsFiltersCategoryFilter {
  protected readonly countTo = countTo;
  protected readonly cx = cx;
  protected readonly extractTranslated = extractTranslated;

  private readonly productFilters = useProductFilters();
  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Filters/CategoryFilter', MESSAGES);
  protected readonly searchQuery = signal('');

  // Use shared category data from the centralized composable
  protected readonly productSearchData = useProductSearchData(useListingScope());

  // Selected categories from filters
  protected readonly selectedCategories = computed(() => this.productFilters.filters().categories);

  // Filter categories based on search query and sort by product count
  protected readonly filteredCategories = computed(() => {
    return this.productSearchData
      .allCategories()
      ?.slice()
      .sort((a, b) => {
        const aIsSelected = this.selectedCategories().includes(a.id.toString());
        const bIsSelected = this.selectedCategories().includes(b.id.toString());

        // Selected categories always come first
        if (aIsSelected && !bIsSelected) return -1;
        if (!aIsSelected && bIsSelected) return 1;

        // Then sort by product count (descending)
        const aCount = this.productSearchData.categoryFacets()[a.id] ?? 0;
        const bCount = this.productSearchData.categoryFacets()[b.id] ?? 0;
        if (aCount !== bCount) return bCount - aCount;

        // Finally, maintain tree order for categories with same count
        return 0;
      })
      .filter((category) => {
        const name = extractTranslated(category, 'name', this.i18n.locale());
        return name?.toLowerCase().includes(this.searchQuery().toLowerCase());
      });
  });

  // Toggle category selection
  protected readonly toggleCategory = async (categoryId: string) => {
    const currentCategories = [...this.selectedCategories()];
    const index = currentCategories.indexOf(categoryId);

    // If category is already selected, allow removal
    if (index > -1) {
      currentCategories.splice(index, 1);
      await this.productFilters.updateFilters({ categories: currentCategories });
      return;
    }

    // If category has zero products, don't allow selection
    const categoryCount = this.productSearchData.categoryFacets()[categoryId];
    if (categoryCount === 0) {
      return;
    }

    // Add category to selection
    currentCategories.push(categoryId);
    await this.productFilters.updateFilters({ categories: currentCategories });
  };

  // Check if category is disabled (zero products and not selected)
  protected readonly isCategoryDisabled = (categoryId: string) => {
    return (
      (this.productSearchData.categoryFacets()[categoryId] ?? 0) === 0 &&
      !this.selectedCategories().includes(categoryId)
    );
  };
}
