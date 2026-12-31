import { Component, computed } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import type { ListingFilterChip } from '@shared/types/product-filters';
import { useListingScope } from '@app/composables/use-listing-scope';
import { useProductBrands } from '@app/composables/use-product-brands';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useProductSearchData } from '@app/composables/use-product-search-data';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { CLEARED_FILTERS, isFilterChip } from '@app/utils/product-filters';
import { MESSAGES } from './active-filters.i18n';

/**
 * The filters in force, as removable chips beside the result count,
 * and a "Clear all" after them.
 *
 * The sort is not among them: it has its own control right there, and
 * clearing the filters keeps it (`CLEARED_FILTERS`).
 */
@Component({
  selector: 'app-products-filters-active-filters',
  imports: [UiBadge, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './active-filters.html',
})
export class ProductsFiltersActiveFilters {
  protected readonly CLEARED_FILTERS = CLEARED_FILTERS;

  protected readonly productFilters = useProductFilters();
  protected readonly i18n = useStoreI18n('components/Products/Filters/ActiveFilters', MESSAGES);
  private readonly productSearchData = useProductSearchData(useListingScope());
  private readonly productBrands = useProductBrands(useListingScope());
  protected readonly chips = computed(() => this.productFilters.activeListingChips().filter(isFilterChip));

  protected chipLabel(chip: ListingFilterChip): string {
    switch (chip.type) {
      case 'price': {
        const { min, max } = chip.value;
        if (min !== undefined && max !== undefined)
          return `${this.i18n.n(min, 'currency')} – ${this.i18n.n(max, 'currency')}`;
        if (min !== undefined) return this.i18n.t('from', { price: this.i18n.n(min, 'currency') });
        return max !== undefined ? this.i18n.t('up_to', { price: this.i18n.n(max, 'currency') }) : chip.label;
      }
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
      case 'search':
        return `“${chip.value}”`;
      default:
        return chip.label;
    }
  }

  protected remove(chip: ListingFilterChip) {
    switch (chip.type) {
      case 'category':
        return this.productFilters.updateFilters({
          categories: this.productFilters.filters().categories.filter((id) => id !== chip.value),
        });
      case 'attribute':
        return this.productFilters.updateFilters({
          attributeValues: this.productFilters.filters().attributeValues.filter((id) => id !== chip.value),
        });
      case 'brand':
        return this.productFilters.updateFilters({
          brands: this.productFilters.filters().brands.filter((id) => id !== chip.value),
        });
      case 'price':
        return this.productFilters.updateFilters({ priceMin: undefined, priceMax: undefined });
      default:
        return this.productFilters.removeFilter(chip.key);
    }
  }
}
