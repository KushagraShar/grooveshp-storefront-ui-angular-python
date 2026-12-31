import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { orDefault } from '@ui/core/theme';
import { UiSelect } from '@ui/select/select';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './toolbar.i18n';

/**
 * Products Toolbar Component
 *
 * Unified control bar for sorting, view options, and filter toggle.
 * Provides results count display, sort dropdown, items per page selector,
 * and filter toggle button for mobile devices.
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-toolbar',
  imports: [UiBadge, UiButton, UiSelect],
  host: { 'data-host': '' },
  templateUrl: './toolbar.html',
})
export class WebsideProductsToolbar {
  /** Total number of products matching current filters */
  readonly totalResults = input<number, number | undefined>(0, { transform: orDefault<number>(0) });

  /** Currently selected sort option */
  readonly currentSort = input<string, string | undefined>('', { transform: orDefault<string>('') });

  /** Number of items displayed per page */
  readonly itemsPerPage = input<number, number | undefined>(12, { transform: orDefault<number>(12) });

  /** Whether any filters are currently active */
  readonly hasActiveFilters = input(false, { transform: booleanAttribute });

  /** Count of active filters */
  readonly activeFilterCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });

  /** Emitted when sort option changes */
  readonly sortChange = output<string>();

  /** Emitted when items per page changes */
  readonly itemsPerPageChange = output<number>();

  /** Emitted when filter toggle button is clicked (mobile) */
  readonly toggleFilters = output<void>();

  // Get i18n instance for translations and number formatting
  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Toolbar', MESSAGES);

  // Format the count with thousands separator
  protected readonly formattedCount = computed(() => {
    return new Intl.NumberFormat(this.i18n.locale()).format(this.totalResults()!);
  });

  // Sort options for the dropdown — values must match the Meilisearch search
  // endpoint's allowlist (``_ALLOWED_PRODUCT_SORT_FIELDS`` in the Django
  // ``search`` app): finalPrice, likesCount, viewCount, createdAt (each with an
  // optional ``-`` prefix for descending). Unknown fields are silently dropped
  // and the default order is returned, so these must stay camelCase to match the
  // backend and ``ActiveFilters.getSortLabel``.
  protected readonly sortOptions = [
    { label: this.i18n.t('sort.recommended'), value: 'recommended' },
    { label: this.i18n.t('sort.newest'), value: '-createdAt' },
    { label: this.i18n.t('sort.priceAsc'), value: 'effectivePrice' },
    { label: this.i18n.t('sort.priceDesc'), value: '-effectivePrice' },
    { label: this.i18n.t('sort.mostViewed'), value: '-viewCount' },
  ];

  // Items per page options - using component i18n translations
  protected readonly itemsPerPageOptions = [
    { label: this.i18n.t('itemsPerPage.twelve'), value: 12 },
    { label: this.i18n.t('itemsPerPage.twenty'), value: 20 },
    { label: this.i18n.t('itemsPerPage.twentyFour'), value: 24 },
    { label: this.i18n.t('itemsPerPage.fortyEight'), value: 48 },
  ];

  // Handlers for user interactions
  protected readonly handleSortChange = (value: any) => {
    if (value && typeof value === 'string') {
      // Convert 'recommended' back to empty string for the URL
      this.sortChange.emit(value === 'recommended' ? '' : value);
    }
  };

  protected readonly handleItemsPerPageChange = (value: unknown) => {
    // The select can hand back the picked value as a STRING, so a
    // `typeof value === 'number'` guard would reject the pick and the
    // control would do nothing.
    const next = Number(value);
    if (Number.isFinite(next) && next > 0) this.itemsPerPageChange.emit(next);
  };

  protected readonly handleToggleFilters = () => {
    this.toggleFilters.emit();
  };
}
