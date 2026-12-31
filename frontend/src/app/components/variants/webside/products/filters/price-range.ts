import { Component, computed, signal } from '@angular/core';
import { useDebounceFn } from '@core/browser';
import { useId } from '@core/id';
import { watch } from '@core/reactivity';
import { UiSlot } from '@ui/core/slot';
import { UiInput } from '@ui/input/input';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiSlider } from '@ui/slider/slider';
import { useListingScope } from '@app/composables/use-listing-scope';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useProductSearchData } from '@app/composables/use-product-search-data';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './price-range.i18n';

/**
 * Price Range Filter Component
 *
 * Interactive price range filter using dual-thumb slider for min/max selection.
 * Uses shared price statistics from useProductSearchData composable.
 *
 * Features:
 * - Dual-thumb slider for intuitive range selection
 * - Manual input fields for precise values
 * - Currency formatting with thousands separator
 * - Debounced updates (300ms) to reduce API calls
 * - Bidirectional sync with URL parameters
 * - Accessible with proper ARIA labels
 * - SSR-compatible with proper hydration handling
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-filters-price-range',
  imports: [UiInput, UiSkeleton, UiSlider, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './price-range.html',
})
export class WebsideProductsFiltersPriceRange {
  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Filters/PriceRange', MESSAGES);
  private readonly productFilters = useProductFilters();
  protected readonly rangeTextId = useId();

  // Use shared price stats from the centralized composable
  protected readonly productSearchData = useProductSearchData(useListingScope());

  // Get currency symbol from i18n
  protected readonly currencySymbol = computed(() => {
    // Format 0 as currency and extract just the symbol
    const formatted = this.i18n.n(0, 'currency');
    return formatted.replace(/[\d\s.,]+/g, '').trim();
  });

  /**
   * Check if price statistics are valid and loaded
   */
  protected readonly hasValidStats = computed(() => {
    return (
      this.productSearchData.isPriceStatsLoaded() &&
      this.productSearchData.priceStats().min !== this.productSearchData.priceStats().max
    );
  });

  // Local override state - null means use computed values (SSR-safe)
  // Only set when user interacts with the slider for immediate feedback
  private readonly localOverride = signal<[number, number] | null>(null);

  // The actual price range - uses local override if set, otherwise derives from filters/priceStats
  // This ensures SSR renders with the correct values from the payload
  protected readonly currentPriceRange = computed<[number, number]>(() => {
    if (this.localOverride()) {
      return this.localOverride()!;
    }
    return [
      this.productFilters.filters().priceMin ?? this.productSearchData.priceStats().min,
      this.productFilters.filters().priceMax ?? this.productSearchData.priceStats().max,
    ];
  });

  /**
   * Debounced update to URL parameters (for input fields)
   */
  private readonly debouncedUpdateUrl = useDebounceFn((range: [number, number]) => {
    this.productFilters.updateFilters({
      priceMin: range[0] !== this.productSearchData.priceStats().min ? range[0] : undefined,
      priceMax: range[1] !== this.productSearchData.priceStats().max ? range[1] : undefined,
    });
    // Clear local override after URL is updated - let computed take over
    this.localOverride.set(null);
  }, 300);

  constructor() {
    // Sync from URL changes (e.g., browser back/forward, external navigation)
    // Clear local override when URL changes externally
    watch([() => this.productFilters.filters().priceMin, () => this.productFilters.filters().priceMax], () => {
      // Clear override so computed takes over with new URL values
      this.localOverride.set(null);
    });
  }

  /**
   * Update URL immediately (for slider commit)
   */
  private updateUrl(range: [number, number]) {
    this.productFilters.updateFilters({
      priceMin: range[0] !== this.productSearchData.priceStats().min ? range[0] : undefined,
      priceMax: range[1] !== this.productSearchData.priceStats().max ? range[1] : undefined,
    });
    // Clear local override after URL is updated - let computed take over
    this.localOverride.set(null);
  }

  /**
   * Handle slider value changes during drag - only update local state for visual feedback
   */
  protected onSliderChange(value: [number, number] | undefined) {
    if (!value) return;
    this.localOverride.set(value);
  }

  /**
   * Handle slider commit (when user releases the thumb) - trigger API call
   */
  protected onSliderCommit() {
    if (this.localOverride()) {
      this.updateUrl(this.localOverride()!);
    }
  }

  /**
   * Handle min input change
   */
  protected onMinChange(event: Event) {
    const target = event.target as HTMLInputElement;
    const value = Number(target.value);
    if (!Number.isNaN(value)) {
      const newRange: [number, number] = [value, this.currentPriceRange()[1]];
      this.localOverride.set(newRange);
      this.debouncedUpdateUrl(newRange);
    }
  }

  /**
   * Handle max input change
   */
  protected onMaxChange(event: Event) {
    const target = event.target as HTMLInputElement;
    const value = Number(target.value);
    if (!Number.isNaN(value)) {
      const newRange: [number, number] = [this.currentPriceRange()[0], value];
      this.localOverride.set(newRange);
      this.debouncedUpdateUrl(newRange);
    }
  }
}
