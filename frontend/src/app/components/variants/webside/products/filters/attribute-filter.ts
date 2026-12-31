import { Component, computed, input, signal } from '@angular/core';
import { countTo } from '@core/collections';
import { writableComputed } from '@core/reactivity';
import { UiAccordion } from '@ui/accordion/accordion';
import { UiBadge } from '@ui/badge/badge';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiScrollArea } from '@ui/scroll-area/scroll-area';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { AttributeValue } from '@shared/openapi/types.gen';
import { useListingScope } from '@app/composables/use-listing-scope';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useProductSearchData } from '@app/composables/use-product-search-data';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { labelMatches } from '@app/utils/filter-search';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './attribute-filter.i18n';

/**
 * Attribute Filter Component
 *
 * Displays product attributes grouped by type with multi-select checkboxes.
 * Shows facet counts and disables values with zero products.
 * Follows the same pattern as `category-filter.ts`.
 *
 * `query` is the sidebar's filter search, already folded (`foldText`): an
 * attribute whose own name matches stays whole; any other keeps its
 * matching values (and the selected ones) or drops out.
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-filters-attribute-filter',
  imports: [UiAccordion, UiBadge, UiIcon, UiScrollArea, UiSkeleton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './attribute-filter.html',
})
export class WebsideProductsFiltersAttributeFilter {
  readonly query = input<string>();

  protected readonly countTo = countTo;
  protected readonly cx = cx;

  private readonly productFilters = useProductFilters();
  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Filters/AttributeFilter', MESSAGES);

  // Use shared attribute data from the centralized composable
  protected readonly productSearchData = useProductSearchData(useListingScope());

  // Selected attribute values from filters
  protected readonly selectedAttributeValues = computed(() => this.productFilters.filters().attributeValues);

  // Group attributes by attribute type for accordion display
  private readonly attributeGroups = computed(() => {
    if (!this.productSearchData.allAttributes()?.results || !this.productSearchData.allAttributeValues()?.results)
      return [];

    // Create a map of attribute values by attribute ID for quick lookup
    const valuesByAttributeId = new Map<number, AttributeValue[]>();
    this.productSearchData.allAttributeValues()!.results.forEach((value) => {
      if (!valuesByAttributeId.has(value.attribute)) {
        valuesByAttributeId.set(value.attribute, []);
      }
      valuesByAttributeId.get(value.attribute)!.push(value);
    });

    return this.productSearchData
      .allAttributes()!
      .results.map((attribute) => {
        // Extract attribute name
        const name = extractTranslated(attribute, 'name', this.i18n.locale());

        // Get values for this attribute
        const attributeValues = valuesByAttributeId.get(attribute.id) || [];

        // Process and sort attribute values
        const values = attributeValues
          .filter((v) => v.active) // Only show active values
          .map((value) => {
            const valueLabel = extractTranslated(value, 'value', this.i18n.locale());
            const count = this.productSearchData.attributeValueFacets()[value.id] ?? 0;
            const isSelected = this.selectedAttributeValues().includes(value.id.toString());

            return {
              id: value.id,
              label: valueLabel,
              count,
              isSelected,
              sortOrder: value.sortOrder ?? 0,
            };
          })
          .sort((a, b) => {
            // Sort by: selected first, then by product count, then by sort_order
            if (a.isSelected && !b.isSelected) return -1;
            if (!a.isSelected && b.isSelected) return 1;

            if (a.count !== b.count) return b.count - a.count;

            return a.sortOrder - b.sortOrder;
          });

        return {
          id: attribute.id,
          name,
          values,
        };
      })
      .filter((group) => group.values.length > 0); // Only show groups with values
  });

  // The groups the filter search leaves
  protected readonly shownGroups = computed(() => {
    const needle = this.query();
    if (!needle) return this.attributeGroups();
    return this.attributeGroups().flatMap((group) => {
      if (labelMatches(group.name ?? '', needle)) return [group];
      const values = group.values.filter((value) => value.isSelected || labelMatches(value.label ?? '', needle));
      return values.some((value) => labelMatches(value.label ?? '', needle)) ? [{ ...group, values }] : [];
    });
  });

  // Folded or opened by hand; while the filter search is set every group it
  // leaves is open, and folding is not remembered.
  private readonly foldedOpen = signal<string[]>([]);

  protected readonly openGroups = writableComputed({
    get: () => (this.query() ? this.shownGroups().map((group) => group.id.toString()) : this.foldedOpen()),
    set: (open: string[]) => {
      if (!this.query()) this.foldedOpen.set(open);
    },
  });

  // Toggle attribute value selection
  protected readonly toggleAttributeValue = async (valueId: string) => {
    const currentValues = [...this.selectedAttributeValues()];
    const index = currentValues.indexOf(valueId);

    // If value is already selected, allow removal
    if (index > -1) {
      currentValues.splice(index, 1);
      await this.productFilters.updateFilters({ attributeValues: currentValues });
      return;
    }

    // If value has zero products, don't allow selection
    const count = this.productSearchData.attributeValueFacets()[valueId] ?? 0;
    if (count === 0) {
      return;
    }

    // Add to selection
    currentValues.push(valueId);
    await this.productFilters.updateFilters({ attributeValues: currentValues });
  };

  // Check if value is disabled (zero products and not selected)
  protected readonly isValueDisabled = (valueId: string) => {
    return (
      (this.productSearchData.attributeValueFacets()[valueId] ?? 0) === 0 &&
      !this.selectedAttributeValues().includes(valueId)
    );
  };
}
