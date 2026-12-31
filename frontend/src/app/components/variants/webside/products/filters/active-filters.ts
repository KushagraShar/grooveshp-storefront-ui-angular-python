import { Component } from '@angular/core';
import { UiTransition, UiTransitionGroup } from '@core/transition';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import type { ListingFilterChip } from '@shared/types/product-filters';
import { useListingScope } from '@app/composables/use-listing-scope';
import { useProductBrands } from '@app/composables/use-product-brands';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useProductSearchData } from '@app/composables/use-product-search-data';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './active-filters.i18n';

/**
 * Active Filters Component
 *
 * Displays currently active filters as removable chips with smooth animations.
 * Provides visual feedback for applied filters and allows users to remove
 * individual filters or clear all filters at once.
 * Uses shared category data from useProductSearchData composable.
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-filters-active-filters',
  imports: [UiBadge, UiButton, UiIcon, UiTransition, UiTransitionGroup],
  host: { 'data-host': '' },
  styleUrl: './active-filters.css',
  templateUrl: './active-filters.html',
})
export class WebsideProductsFiltersActiveFilters {
  protected readonly productFilters = useProductFilters();
  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Filters/ActiveFilters', MESSAGES);

  // Use shared category and attribute value name maps from the centralized composable
  private readonly productSearchData = useProductSearchData(useListingScope());

  private readonly productBrands = useProductBrands(useListingScope());

  /**
   * Format filter value for display
   */
  protected readonly formatFilterValue = (chip: ListingFilterChip): string => {
    switch (chip.type) {
      case 'price':
        if (chip.value.min !== undefined && chip.value.max !== undefined) {
          return `${this.i18n.n(chip.value.min, 'currency')} – ${this.i18n.n(chip.value.max, 'currency')}`;
        } else if (chip.value.min !== undefined) {
          return `${this.i18n.n(chip.value.min, 'currency')}+`;
        } else if (chip.value.max !== undefined) {
          return this.i18n.t('up_to', { price: this.i18n.n(chip.value.max, 'currency') });
        }
        return chip.label;
      case 'likes':
        return this.i18n.t('min_likes', { count: chip.value });
      case 'views':
        return this.i18n.t('min_views', { count: chip.value });
      case 'category':
        return this.productSearchData.getCategoryName(chip.value);
      case 'attribute':
        return this.productSearchData.getAttributeValueName(chip.value);
      case 'brand':
        return this.productBrands.getBrandName(chip.value);
      case 'in_stock':
      case 'on_offer':
        return chip.label;
      case 'search':
        return `"${chip.value}"`;
      case 'sort':
        return this.getSortLabel(chip.value);
    }
  };

  /**
   * Get human-readable sort label
   */
  private readonly getSortLabel = (sortValue: string): string => {
    const sortLabels: Record<string, string> = {
      effectivePrice: this.i18n.t('sort.price_asc'),
      '-effectivePrice': this.i18n.t('sort.price_desc'),
      '-likesCount': this.i18n.t('sort.popularity'),
      '-viewCount': this.i18n.t('sort.most_viewed'),
      '-createdAt': this.i18n.t('sort.newest'),
      '-availabilityPriority': this.i18n.t('sort.default'),
    };
    return sortLabels[sortValue] || sortValue;
  };

  /**
   * Get icon for filter type
   */
  protected readonly getFilterIcon = (type: string): string => {
    const icons: Record<string, string> = {
      search: 'i-heroicons-magnifying-glass',
      price: 'i-heroicons-currency-euro',
      likes: 'i-heroicons-heart',
      views: 'i-heroicons-eye',
      category: 'i-heroicons-folder',
      attribute: 'i-heroicons-tag',
      brand: 'i-heroicons-building-storefront',
      in_stock: 'i-heroicons-check-circle',
      on_offer: 'i-heroicons-receipt-percent',
      sort: 'i-heroicons-arrows-up-down',
    };
    return icons[type] || 'i-heroicons-funnel';
  };

  /**
   * Handle filter removal
   */
  protected readonly handleRemoveFilter = async (chip: ListingFilterChip) => {
    if (chip.type === 'category') {
      const newCategories = this.productFilters.filters().categories.filter((cat) => cat !== chip.value);
      await this.productFilters.updateFilters({ categories: newCategories });
    } else if (chip.type === 'attribute') {
      const newAttributeValues = this.productFilters
        .filters()
        .attributeValues.filter((attrVal) => attrVal !== chip.value);
      await this.productFilters.updateFilters({ attributeValues: newAttributeValues });
    } else if (chip.type === 'brand') {
      const newBrands = this.productFilters.filters().brands.filter((brand) => brand !== chip.value);
      await this.productFilters.updateFilters({ brands: newBrands });
    } else if (chip.type === 'price') {
      await this.productFilters.updateFilters({ priceMin: undefined, priceMax: undefined });
    } else {
      await this.productFilters.removeFilter(chip.key);
    }
  };
}
