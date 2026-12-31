import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input, signal } from '@angular/core';
import { nextRender } from '@core/lifecycle';
import { watch, writableComputed } from '@core/reactivity';
import { UiAccordion } from '@ui/accordion/accordion';
import type { AccordionItem } from '@ui/accordion/accordion';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiSeparator } from '@ui/separator/separator';
import { UiSlideover } from '@ui/slideover/slideover';
import { foldText } from '@shared/utils/fold-text';
import { WebsideProductsFiltersActiveFilters } from '@app/components/variants/webside/products/filters/active-filters';
import { WebsideProductsFiltersAttributeFilter } from '@app/components/variants/webside/products/filters/attribute-filter';
import { WebsideProductsFiltersAvailabilityFilter } from '@app/components/variants/webside/products/filters/availability-filter';
import { WebsideProductsFiltersBrandFilter } from '@app/components/variants/webside/products/filters/brand-filter';
import { WebsideProductsFiltersCategoryFilter } from '@app/components/variants/webside/products/filters/category-filter';
import { WebsideProductsFiltersPopularityFilter } from '@app/components/variants/webside/products/filters/popularity-filter';
import { WebsideProductsFiltersPriceRange } from '@app/components/variants/webside/products/filters/price-range';
import { WebsideProductsFiltersViewCountFilter } from '@app/components/variants/webside/products/filters/view-count-filter';
import { useDevice } from '@app/composables/use-device';
import { useListingScope } from '@app/composables/use-listing-scope';
import { useProductBrands } from '@app/composables/use-product-brands';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useProductSearchData } from '@app/composables/use-product-search-data';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { buildAttributeGroups } from '@app/utils/attribute-groups';
import { buildBrandOptions } from '@app/utils/brand-options';
import type { BrandOption } from '@app/utils/brand-options';
import { FILTER_SEARCH_MIN_SECTIONS, labelMatches, narrowOptions } from '@app/utils/filter-search';
import { translatorFor } from '@app/utils/translate';
import { MESSAGES } from './sidebar.i18n';

// One member per slot, so each slot's `item` is typed by its own shape.
type SectionBase = AccordionItem & { value: string; title: string };

type Section =
  | (SectionBase & { slot: 'price' | 'popularity' | 'views' | 'categories' | 'availability' })
  | (SectionBase & { slot: 'brand'; options: BrandOption[] })
  | (SectionBase & { slot: 'attributes'; query: string });

/**
 * Products Sidebar Component
 *
 * A modern, responsive filter sidebar for the product listing page.
 * Uses `ui-accordion` for collapsible filter sections and `ui-slideover` for mobile.
 *
 * Features:
 * - Accordion-based filter sections with smooth animations
 * - Brand and availability (in stock, on offer) sections
 * - A quick search over the sections and a button that opens or folds all
 * - Responsive: Slideover on mobile/tablet, a sidebar column on desktop
 * - Active filter count badges per section
 * - Clear all filters functionality
 * - Accessible with proper ARIA labels and keyboard navigation
 * - Reduced motion support
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-sidebar',
  imports: [
    NgTemplateOutlet,
    UiAccordion,
    UiAttrs,
    UiButton,
    UiCard,
    UiIcon,
    UiInput,
    UiSeparator,
    UiSlideover,
    UiSlot,
    WebsideProductsFiltersActiveFilters,
    WebsideProductsFiltersAttributeFilter,
    WebsideProductsFiltersAvailabilityFilter,
    WebsideProductsFiltersBrandFilter,
    WebsideProductsFiltersCategoryFilter,
    WebsideProductsFiltersPopularityFilter,
    WebsideProductsFiltersPriceRange,
    WebsideProductsFiltersViewCountFilter,
  ],
  host: { 'data-host': '' },
  styleUrl: './sidebar.css',
  templateUrl: './sidebar.html',
})
export class WebsideProductsSidebar {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Sidebar/index', MESSAGES);
  protected readonly device = useDevice();
  protected readonly productFilters = useProductFilters();
  private readonly productSearchData = useProductSearchData(useListingScope());
  private readonly productBrands = useProductBrands(useListingScope());
  protected readonly slideoverOpen = signal(false);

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

  private readonly attributeGroups = computed(() =>
    buildAttributeGroups(
      this.productSearchData.allAttributes()?.results ?? [],
      this.productSearchData.allAttributeValues()?.results ?? [],
      this.productSearchData.attributeValueFacets(),
      this.productFilters.filters().attributeValues,
      translatorFor(this.i18n.locale()),
    ),
  );

  // Accordion items configuration - using slot property for custom body content
  private readonly sections = computed<Section[]>(() => [
    {
      ...this.heading(this.i18n.t('filters.price'), this.productFilters.filterCountBySection().price),
      icon: 'i-heroicons-currency-euro',
      value: 'price',
      slot: 'price',
    },
    {
      ...this.heading(this.i18n.t('filters.popularity'), this.productFilters.filterCountBySection().popularity),
      icon: 'i-heroicons-heart',
      value: 'popularity',
      slot: 'popularity',
    },
    {
      ...this.heading(this.i18n.t('filters.view_count'), this.productFilters.filterCountBySection().viewCount),
      icon: 'i-heroicons-eye',
      value: 'views',
      slot: 'views',
    },
    {
      ...this.heading(this.i18n.t('filters.categories'), this.productFilters.filterCountBySection().categories),
      icon: 'i-heroicons-folder',
      value: 'categories',
      slot: 'categories',
    },
    ...(this.brandOptions().length
      ? [
          {
            ...this.heading(this.i18n.t('filters.brands'), this.productFilters.filterCountBySection().brands),
            icon: 'i-heroicons-building-storefront',
            value: 'brands',
            slot: 'brand' as const,
            options: this.brandOptions(),
          },
        ]
      : []),
    {
      ...this.heading(this.i18n.t('filters.attributes'), this.productFilters.filterCountBySection().attributes),
      icon: 'i-heroicons-tag',
      value: 'attributes',
      slot: 'attributes',
      query: '',
    },
    {
      ...this.heading(this.i18n.t('filters.availability'), this.productFilters.filterCountBySection().availability),
      icon: 'i-heroicons-check-badge',
      value: 'availability',
      slot: 'availability',
    },
  ]);

  // The quick search, offered once the filters outgrow a screen. Each
  // attribute counts as a section of its own, as in the default design.
  // Matching ignores case and accents (`foldText`). A section whose own
  // title matches stays whole; the brand and attribute sections stay with
  // their matching options (and any selected one); the rest drop out.
  protected readonly query = signal('');

  protected readonly searchOffered = computed(
    () => this.sections().length - 1 + this.attributeGroups().length >= FILTER_SEARCH_MIN_SECTIONS,
  );
  private readonly foldedQuery = computed(() => (this.searchOffered() ? foldText(this.query().trim()) : ''));
  protected readonly searching = computed(() => this.foldedQuery() !== '');

  protected readonly shownSections = computed<Section[]>(() => {
    const needle = this.foldedQuery();
    if (!needle) return this.sections();
    return this.sections().flatMap((item): Section[] => {
      if (labelMatches(item.title, needle)) return [item];
      if (item.slot === 'brand') {
        const options = narrowOptions(item.options, needle);
        return options ? [{ ...item, options }] : [];
      }
      if (item.slot === 'attributes') {
        const matches = this.attributeGroups().some(
          (group) =>
            labelMatches(group.label, needle) || group.options.some((option) => labelMatches(option.label, needle)),
        );
        return matches ? [{ ...item, query: needle }] : [];
      }
      return [];
    });
  });

  // Price and categories start open. While a query is set every section it
  // leaves is open, and folding is not remembered: the query is what a
  // shopper is working with.
  private readonly folded = signal<string[]>(['popularity', 'views', 'brands', 'attributes', 'availability']);

  protected readonly openSections = writableComputed({
    get: () =>
      (this.searching() ? this.shownSections() : this.sections())
        .map((item) => item.value)
        .filter((value) => this.searching() || !this.folded().includes(value)),
    set: (open: string[]) => {
      if (this.searching()) return;
      this.folded.set(
        this.sections()
          .map((item) => item.value)
          .filter((value) => !open.includes(value)),
      );
    },
  });

  protected readonly allOpen = computed(() => this.folded().length === 0);

  constructor() {
    // Focus management for slideover
    watch(this.slideoverOpen, (isOpen) => {
      if (isOpen && this.device.isMobileOrTablet()) {
        nextRender(() => {
          const slideover = document.querySelector('[role="dialog"]');
          const firstFocusable = slideover?.querySelector<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          );
          firstFocusable?.focus();
        });
      }
    });
  }

  /** A section's heading, with how many of its filters are on. */
  private heading(title: string, count: number) {
    return { title, label: count > 0 ? `${title} (${count})` : title };
  }

  protected toggleAll() {
    this.folded.set(this.allOpen() ? this.sections().map((item) => item.value) : []);
  }

  protected handleClearFilters() {
    this.productFilters.clearFilters();
    if (this.device.isMobileOrTablet()) {
      this.slideoverOpen.set(false);
    }
  }

  toggleDrawer() {
    this.slideoverOpen.set(!this.slideoverOpen());
  }
}
