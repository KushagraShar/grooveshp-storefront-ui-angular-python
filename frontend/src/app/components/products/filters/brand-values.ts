import { Component, input } from '@angular/core';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { useProductFilters } from '@app/composables/use-product-filters';
import type { BrandOption } from '@app/utils/brand-options';

/**
 * The brands as checkboxes, each with how many products in the listing
 * carry it. Ticking one writes the URL; the listing follows.
 */
@Component({
  selector: 'app-products-filters-brand-values',
  imports: [UiCheckbox, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './brand-values.html',
})
export class ProductsFiltersBrandValues {
  readonly options = input.required<BrandOption[]>();

  private readonly productFilters = useProductFilters();

  protected toggle(id: string, checked: boolean | 'indeterminate') {
    const rest = this.productFilters.filters().brands.filter((value) => value !== id);
    this.productFilters.updateFilters({ brands: checked === true ? [...rest, id] : rest });
  }
}
