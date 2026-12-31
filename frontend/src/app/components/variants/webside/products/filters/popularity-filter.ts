import { Component, computed, signal } from '@angular/core';
import { watch } from '@core/reactivity';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiSlider } from '@ui/slider/slider';
import { useProductFacetStats } from '@app/composables/use-product-facet-stats';
import { useProductFilters } from '@app/composables/use-product-filters';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './popularity-filter.i18n';

/**
 * Popularity Filter Component
 *
 * Interactive filter for minimum likes count using single-thumb slider.
 * Fetches likes statistics from Meilisearch and provides debounced updates
 * for optimal performance.
 *
 * @component
 */
@Component({
  selector: 'app-webside-products-filters-popularity-filter',
  imports: [UiIcon, UiSkeleton, UiSlider],
  host: { 'data-host': '' },
  templateUrl: './popularity-filter.html',
})
export class WebsideProductsFiltersPopularityFilter {
  protected readonly i18n = useStoreI18n('components/variants/webside/Products/Filters/PopularityFilter', MESSAGES);
  private readonly productFilters = useProductFilters();

  // The store's likes range, from the listing's own search.
  private readonly productFacetStats = useProductFacetStats('likes_count');

  protected readonly likesStats = computed(() => this.productFacetStats.stats() || { min: 0, max: 1000 });

  /**
   * Check if likes statistics are valid
   */
  protected readonly hasValidStats = computed(() => {
    return this.likesStats().min !== this.likesStats().max;
  });

  // Local override state - null means use computed values (SSR-safe)
  // Only set when user interacts with the slider for immediate feedback
  private readonly localOverride = signal<number | null>(null);

  // The actual likes min value - uses local override if set, otherwise derives from filters/stats
  protected readonly currentLikesMin = computed(() => {
    if (this.localOverride() !== null) {
      return this.localOverride()!;
    }
    return this.productFilters.filters().likesMin ?? this.likesStats().min;
  });

  // Format number with locale
  protected readonly formattedValue = computed(() => {
    return new Intl.NumberFormat(this.i18n.locale()).format(this.currentLikesMin());
  });

  protected readonly formattedMax = computed(() =>
    new Intl.NumberFormat(this.i18n.locale()).format(this.likesStats().max),
  );

  constructor() {
    // Sync from URL changes (e.g., browser back/forward, external navigation)
    // Clear local override when URL changes externally
    watch(
      () => this.productFilters.filters().likesMin,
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
      likesMin: value !== this.likesStats().min ? value : undefined,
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
