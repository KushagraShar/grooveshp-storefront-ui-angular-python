import { Component, computed, signal } from '@angular/core';
import { watch } from '@core/reactivity';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiSlider } from '@ui/slider/slider';
import { useProductFacetStats } from '@app/composables/use-product-facet-stats';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './view-count-filter.i18n';

/**
 * View Count Filter Component
 *
 * Interactive filter for minimum view count using single-thumb slider.
 * Fetches view count statistics from Meilisearch and provides debounced updates
 * for optimal performance.
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-filters-view-count-filter',
  imports: [UiIcon, UiSkeleton, UiSlider],
  host: { 'data-host': '' },
  templateUrl: './view-count-filter.html',
})
export class WebsideProductsFiltersViewCountFilter {
  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Filters/ViewCountFilter', MESSAGES);
  private readonly productFilters = useProductFilters();

  // The store's view-count range, from the listing's own search.
  private readonly productFacetStats = useProductFacetStats('view_count');

  protected readonly viewsStats = computed(() => this.productFacetStats.stats() || { min: 0, max: 10000 });

  /**
   * Check if view count statistics are valid
   */
  protected readonly hasValidStats = computed(() => {
    return this.viewsStats().min !== this.viewsStats().max;
  });

  // Local override state - null means use computed values (SSR-safe)
  // Only set when user interacts with the slider for immediate feedback
  private readonly localOverride = signal<number | null>(null);

  // The actual views min value - uses local override if set, otherwise derives from filters/stats
  protected readonly currentViewsMin = computed(() => {
    if (this.localOverride() !== null) {
      return this.localOverride()!;
    }
    return this.productFilters.filters().viewsMin ?? this.viewsStats().min;
  });

  // Format number with locale
  protected readonly formattedValue = computed(() => {
    return new Intl.NumberFormat(this.i18n.locale()).format(this.currentViewsMin());
  });

  protected readonly formattedMax = computed(() =>
    new Intl.NumberFormat(this.i18n.locale()).format(this.viewsStats().max),
  );

  constructor() {
    // Sync from URL changes (e.g., browser back/forward, external navigation)
    // Clear local override when URL changes externally
    watch(
      () => this.productFilters.filters().viewsMin,
      () => {
        this.localOverride.set(null);
      },
    );
  }

  /**
   * Update URL immediately (for slider commit)
   */
  private async updateUrl(value: number) {
    await this.productFilters.updateFilters({
      viewsMin: value !== this.viewsStats().min ? value : undefined,
    });
    // Clear local override after URL is updated - let computed take over
    this.localOverride.set(null);
  }

  /**
   * Handle slider value changes during drag - only update local state for visual feedback
   */
  protected onSliderChange(value: number | undefined) {
    if (value === undefined) return;
    this.localOverride.set(value);
  }

  /**
   * Handle slider commit (when user releases the thumb) - trigger API call
   */
  protected onSliderCommit() {
    if (this.localOverride() !== null) {
      this.updateUrl(this.localOverride()!);
    }
  }
}
