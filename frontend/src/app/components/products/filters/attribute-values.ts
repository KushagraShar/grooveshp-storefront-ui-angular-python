import { Component, input } from '@angular/core';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { useProductFilters } from '@app/composables/use-product-filters';
import type { AttributeGroup } from '@app/utils/attribute-groups';

/**
 * One attribute's values as checkboxes, each with how many products in
 * the listing carry it. Ticking one writes the URL; the listing follows.
 */
@Component({
  selector: 'app-products-filters-attribute-values',
  imports: [UiCheckbox, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './attribute-values.html',
})
export class ProductsFiltersAttributeValues {
  readonly group = input.required<AttributeGroup>();

  private readonly productFilters = useProductFilters();

  protected toggle(id: string, checked: boolean | 'indeterminate') {
    const rest = this.productFilters.filters().attributeValues.filter((value) => value !== id);
    this.productFilters.updateFilters({ attributeValues: checked === true ? [...rest, id] : rest });
  }
}
