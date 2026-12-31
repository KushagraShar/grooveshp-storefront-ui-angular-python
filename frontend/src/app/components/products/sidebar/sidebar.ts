import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { writableComputed } from '@core/reactivity';
import { UiAccordion } from '@ui/accordion/accordion';
import type { AccordionItem } from '@ui/accordion/accordion';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiDrawer } from '@ui/drawer/drawer';
import { UiInput } from '@ui/input/input';
import { foldText } from '@shared/utils/fold-text';
import { ProductsFiltersAttributeValues } from '@app/components/products/filters/attribute-values';
import { ProductsFiltersAvailability } from '@app/components/products/filters/availability';
import { ProductsFiltersBrandValues } from '@app/components/products/filters/brand-values';
import { ProductsFiltersCategoryTree } from '@app/components/products/filters/category-tree';
import { ProductsFiltersPriceRange } from '@app/components/products/filters/price-range';
import { useCategoryForest } from '@app/composables/use-category-forest';
import { useListingScope } from '@app/composables/use-listing-scope';
import { useProductBrands } from '@app/composables/use-product-brands';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useProductSearchData } from '@app/composables/use-product-search-data';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { buildAttributeGroups } from '@app/utils/attribute-groups';
import type { AttributeGroup } from '@app/utils/attribute-groups';
import { buildBrandOptions } from '@app/utils/brand-options';
import type { BrandOption } from '@app/utils/brand-options';
import { FILTER_SEARCH_MIN_SECTIONS, labelMatches, narrowOptions } from '@app/utils/filter-search';
import { CLEARED_FILTERS, isFilterChip } from '@app/utils/product-filters';
import { translatorFor } from '@app/utils/translate';
import { MESSAGES } from './sidebar.i18n';

// One member per slot, so each slot's `item` is typed by its own shape.
type SectionItem =
  | (AccordionItem & { value: string; slot: 'category' })
  | (AccordionItem & { value: string; slot: 'price' })
  | (AccordionItem & { value: string; slot: 'brand'; options: BrandOption[] })
  | (AccordionItem & { value: string; slot: 'availability' })
  | (AccordionItem & { value: string; slot: 'attribute'; group: AttributeGroup });

// The heading leaves its last 4px to the section's first control, whose 24px
// target (WCAG 2.5.8) it would reach into; folded or open, the rows stand where
// they would without.
const accordionUi = {
  item: 'border-b border-default pb-1',
  trigger: 'pt-4.5 pb-3.5 text-[0.9375rem] font-bold text-highlighted',
  trailingIcon: 'size-4 text-highlighted',
  content: 'pt-1 pb-3.5',
};

/**
 * The product filters.
 *
 * One set of controls, two frames: a column beside the grid on a wide
 * screen, and a drawer from the bottom on a narrow one. The frames are
 * chosen by CSS, not by the User-Agent — a desktop browser at 500px
 * wide is a narrow screen, and the UA split meant the drawer did not
 * exist there at all, so the filter button toggled nothing.
 *
 * Filtering applies immediately in both: the URL is the filter state,
 * so an "apply" step would only add a way to lose it. The drawer's
 * footer closes it on the results it has already changed, and says how
 * many there are.
 *
 * Sections: the category tree, the price, the brands, then one per
 * attribute, then the availability switches — each open until a shopper folds it.
 *
 * A column of many sections gets a quick search on top (`utils/filter-search.ts`)
 * and, always, one button that opens or folds every section.
 */
@Component({
  selector: 'app-products-sidebar',
  imports: [
    NgTemplateOutlet,
    ProductsFiltersAttributeValues,
    ProductsFiltersAvailability,
    ProductsFiltersBrandValues,
    ProductsFiltersCategoryTree,
    ProductsFiltersPriceRange,
    UiAccordion,
    UiAttrs,
    UiButton,
    UiDrawer,
    UiInput,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './sidebar.html',
})
export class ProductsSidebar {
  /** How many products the filters leave, for the drawer's button. */
  readonly totalResults = input.required<number>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly CLEARED_FILTERS = CLEARED_FILTERS;
  protected readonly accordionUi = accordionUi;

  protected readonly i18n = useStoreI18n('components/Products/Sidebar/index', MESSAGES);
  protected readonly productFilters = useProductFilters();
  private readonly productSearchData = useProductSearchData(useListingScope());
  private readonly productBrands = useProductBrands(useListingScope());
  private readonly categoryForest = useCategoryForest();

  // Not before the list is here: until then a selected brand has no name to show.
  private readonly brandOptions = computed(() =>
    this.productBrands.allBrands()
      ? buildBrandOptions(
          this.productBrands.allBrands()!,
          this.productBrands.brandFacets(),
          this.productFilters.filters().brands,
        )
      : [],
  );

  protected readonly drawerOpen = signal(false);

  private readonly attributeGroups = computed(() =>
    buildAttributeGroups(
      this.productSearchData.allAttributes()?.results ?? [],
      this.productSearchData.allAttributeValues()?.results ?? [],
      this.productSearchData.attributeValueFacets(),
      this.productFilters.filters().attributeValues,
      translatorFor(this.i18n.locale()),
    ),
  );

  private readonly sections = computed<SectionItem[]>(() => [
    ...(this.categoryForest.forest().length
      ? [{ label: this.i18n.t('category'), value: 'category', slot: 'category' as const }]
      : []),
    // The slider needs a range to slide over: a listing whose products all
    // cost the same has none.
    ...(this.productSearchData.isPriceStatsLoaded() &&
    this.productSearchData.priceStats().min !== this.productSearchData.priceStats().max
      ? [{ label: this.i18n.t('price'), value: 'price', slot: 'price' as const }]
      : []),
    ...(this.brandOptions().length
      ? [{ label: this.i18n.t('brand'), value: 'brand', slot: 'brand' as const, options: this.brandOptions() }]
      : []),
    ...this.attributeGroups().map((group) => ({
      label: group.label,
      value: `attribute-${group.id}`,
      slot: 'attribute' as const,
      group,
    })),
    { label: this.i18n.t('availability'), value: 'availability', slot: 'availability' as const },
  ]);

  // The quick search. Matching ignores case and accents (`foldText`). A
  // section whose own label matches stays whole; a brand or attribute section
  // with a matching option stays with those options (and any selected one);
  // the rest drop out.
  protected readonly query = signal('');

  protected readonly searchOffered = computed(() => this.sections().length >= FILTER_SEARCH_MIN_SECTIONS);
  private readonly foldedQuery = computed(() => (this.searchOffered() ? foldText(this.query().trim()) : ''));
  protected readonly searching = computed(() => this.foldedQuery() !== '');

  protected readonly shownSections = computed<SectionItem[]>(() => {
    const needle = this.foldedQuery();
    if (!needle) return this.sections();
    return this.sections().flatMap((section): SectionItem[] => {
      if (labelMatches(section.label ?? '', needle)) return [section];
      if (section.slot === 'brand') {
        const options = narrowOptions(section.options, needle);
        return options ? [{ ...section, options }] : [];
      }
      if (section.slot === 'attribute') {
        const options = narrowOptions(section.group.options, needle);
        return options ? [{ ...section, group: { ...section.group, options } }] : [];
      }
      return [];
    });
  });

  // Every section starts open, a section that appears later (attributes
  // arriving with the data) included: what is stored is what was folded.
  // While a query is set every section it leaves is open, and folding is
  // not stored: the query is what a shopper is working with.
  private readonly folded = signal<string[]>([]);

  protected readonly openSections = writableComputed({
    get: () =>
      (this.searching() ? this.shownSections() : this.sections())
        .map((section) => section.value)
        .filter((value) => this.searching() || !this.folded().includes(value)),
    set: (open: string[]) => {
      if (this.searching()) return;
      this.folded.set(
        this.sections()
          .map((section) => section.value)
          .filter((value) => !open.includes(value)),
      );
    },
  });

  protected readonly allOpen = computed(() => this.folded().length === 0);
  protected readonly hasFilters = computed(() => this.productFilters.activeListingChips().some(isFilterChip));

  protected toggleAll() {
    this.folded.set(this.allOpen() ? this.sections().map((section) => section.value) : []);
  }

  toggleDrawer() {
    this.drawerOpen.set(!this.drawerOpen());
  }
}
