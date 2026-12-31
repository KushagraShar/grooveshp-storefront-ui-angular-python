import { Component, computed, input } from '@angular/core';
import { UiProgress } from '@ui/progress/progress';
import type { RatingDistribution } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { starBuckets } from '@app/utils/review-distribution';
import { MESSAGES } from './overview.i18n';
import { ProductReviewsStars } from './stars';

/**
 * The product page's review summary: the average in large figures with
 * its stars, and how many reviews it rests on.
 *
 * Under them one bar per star, bucketed from the API's per-rate counts
 * (`starBuckets`): a store with reviews but no distribution draws none.
 */
@Component({
  selector: 'app-product-reviews-overview',
  imports: [ProductReviewsStars, UiProgress],
  host: { 'data-host': '' },
  templateUrl: './overview.html',
})
export class ProductReviewsOverview {
  /** The model's average, on its 1..10 scale. */
  readonly average = input.required<number>();

  readonly count = input.required<number>();
  readonly distribution = input.required<RatingDistribution[]>();

  protected readonly i18n = useStoreI18n('components/Product/Reviews/Overview', MESSAGES);
  protected readonly figure = computed(() =>
    this.i18n.n(this.average() / 2, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  );
  protected readonly buckets = computed(() => starBuckets(this.distribution()));

  // No counted review in any bucket: no bars, rather than five 0% rows
  // beside a positive review count.
  protected readonly hasDistribution = computed(() => this.buckets().some((bucket) => bucket.count > 0));
}
