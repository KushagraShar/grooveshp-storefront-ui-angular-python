import { Component, computed, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './stars.i18n';

const STAR_COUNT = 5;

const STAR_ICON = 'i-heroicons-star-solid';

const STAR_SIZE = { xs: 'size-3', card: 'size-3.5', sm: 'size-4' } as const;

/**
 * A rating drawn as five solid stars in half steps: the one read-only
 * star row of every review surface (the summary, a review, the product
 * cards, "My reviews").
 *
 * `rate` is the model's 1..10 scale and may be fractional (an average);
 * the stars are the five a reader counts, the rate rounded to the nearest
 * half star. The row is one image to a screen reader ("Rated 4.5 out of
 * 5"), never five stars. The empty stars take the border token and the
 * filled ones the `--ui-rating` amber, so the row reads the same in every
 * theme and scheme.
 *
 * Drawn with plain elements, not `ui-input-rating`: that is an input (a
 * radio group of ten items per row), about 190 components for a row
 * nobody can change, and a review list mounts one per review.
 */
@Component({
  selector: 'app-product-reviews-stars',
  imports: [UiAttrs, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './stars.html',
})
export class ProductReviewsStars {
  readonly rate = input.required<number>();

  /** `card` is the 14 px row of the product cards. */
  readonly size = input<'xs' | 'card' | 'sm', 'xs' | 'card' | 'sm' | undefined>('xs', {
    transform: orDefault<'xs' | 'card' | 'sm'>('xs'),
  });

  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly STAR_ICON = STAR_ICON;
  protected readonly STAR_SIZE = STAR_SIZE;

  private readonly i18n = useStoreI18n('components/Product/Reviews/Stars', MESSAGES);
  private readonly outOfFive = computed(() => this.rate() / 2);
  protected readonly label = computed(() =>
    this.i18n.t('rated', { n: this.i18n.n(this.outOfFive(), { maximumFractionDigits: 1 }) }),
  );

  /** Each star's filled share: 1, 0.5 or 0. */
  protected readonly fills = computed(() => {
    const halves = Math.round(this.outOfFive() * 2);
    return Array.from({ length: STAR_COUNT }, (_, index) => Math.min(Math.max(halves - index * 2, 0), 2) / 2);
  });
}
