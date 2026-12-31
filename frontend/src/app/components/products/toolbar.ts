import { Component, computed, input, output } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { UiSelect } from '@ui/select/select';
import { ProductsFiltersActiveFilters } from '@app/components/products/filters/active-filters';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { CLEARED_FILTERS, isFilterChip } from '@app/utils/product-filters';
import { MESSAGES } from './toolbar.i18n';

@Component({
  selector: 'app-products-toolbar',
  imports: [ProductsFiltersActiveFilters, UiBadge, UiButton, UiSelect, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './toolbar.html',
})
export class ProductsToolbar {
  /** Total number of products matching the current filters. */
  readonly totalResults = input<number, number | undefined>(0, { transform: orDefault<number>(0) });

  /** The sort the listing is using; empty means the store's own order. */
  readonly currentSort = input<string, string | undefined>('', { transform: orDefault<string>('') });

  readonly itemsPerPage = input<number, number | undefined>(12, { transform: orDefault<number>(12) });

  readonly sortChange = output<string>();
  readonly itemsPerPageChange = output<number>();

  /** The narrow-screen filter drawer. */
  readonly toggleFilters = output<void>();

  protected readonly String = String;
  protected readonly CLEARED_FILTERS = CLEARED_FILTERS;

  protected readonly i18n = useStoreI18n('components/Products/Toolbar', MESSAGES);
  protected readonly productFilters = useProductFilters();

  /** Filters a shopper set; the sort is a choice of its own, not one of them. */
  protected readonly filterCount = computed(() => this.productFilters.activeListingChips().filter(isFilterChip).length);

  protected readonly formattedCount = computed(() =>
    new Intl.NumberFormat(this.i18n.locale()).format(this.totalResults()!),
  );

  /**
   * The values must match the Meilisearch endpoint's allowlist
   * (`_ALLOWED_PRODUCT_SORT_FIELDS` in the Django `search` app):
   * effectivePrice, likesCount, viewCount, createdAt, each with an optional
   * `-` for descending. An unknown field is dropped in silence and the
   * default order comes back.
   */
  protected readonly sortOptions = computed(() => [
    { label: this.i18n.t('sort.recommended'), value: 'recommended' },
    { label: this.i18n.t('sort.newest'), value: '-createdAt' },
    { label: this.i18n.t('sort.priceAsc'), value: 'effectivePrice' },
    { label: this.i18n.t('sort.priceDesc'), value: '-effectivePrice' },
    { label: this.i18n.t('sort.mostViewed'), value: '-viewCount' },
  ]);

  protected readonly sortValue = computed(() => this.currentSort()! || 'recommended');
  protected readonly sortLabel = computed(
    () => this.sortOptions().find((option) => option.value === this.sortValue())?.label,
  );

  protected readonly itemsPerPageOptions = computed(() =>
    [12, 24, 48].map((value) => ({
      label: this.i18n.t('itemsPerPage.n', { n: value }),
      value,
    })),
  );

  protected readonly handleSortChange = (value: unknown) => {
    if (typeof value !== 'string') return;
    // `recommended` is the absence of a sort, which is how the URL
    // spells it: no `?sort=` at all.
    this.sortChange.emit(value === 'recommended' ? '' : value);
  };

  protected readonly handleItemsPerPageChange = (value: unknown) => {
    // The select says what was chosen as it was given or as text; only a
    // count of products goes on.
    const next = Number(value);
    if (Number.isFinite(next) && next > 0) this.itemsPerPageChange.emit(next);
  };
}
