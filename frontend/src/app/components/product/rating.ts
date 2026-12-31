import { booleanAttribute, Component, computed, input } from '@angular/core';
import { UiPrimitive } from '@ui/core/primitive';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { ProductReviewsStars } from '@app/components/product/reviews/stars';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './rating.i18n';

/**
 * A product's rating where it is quoted rather than read: under a card's
 * name ("4.3 · 12") and beside the product page's title, where `href`
 * makes it the link to the reviews.
 *
 * `average` is the model's 1..10 scale, shown as the five stars a reader
 * counts, never "8.6/10". Nothing is drawn for a product nobody has
 * reviewed, so a card without reviews keeps no empty row.
 */
@Component({
  selector: 'app-product-rating',
  imports: [ProductReviewsStars, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './rating.html',
})
export class ProductRating {
  readonly average = input<number | null, number | null | undefined>(null, {
    transform: orDefault<number | null>(null),
  });
  readonly count = input<number | null, number | null | undefined>(null, { transform: orDefault<number | null>(null) });

  /** Names the count ("12 reviews") instead of the bare "12". */
  readonly verbose = input(false, { transform: booleanAttribute });

  /**
   * One star before the figure and the count in brackets ("★ 5,0 (1 review)"),
   * where five stars crowd a short line (a bold hero's product card).
   */
  readonly single = input(false, { transform: booleanAttribute });

  readonly href = input<string>();
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Product/Rating', MESSAGES);
  protected readonly reviews = computed(() => this.count() ?? 0);
  protected readonly figure = computed(() =>
    this.i18n.n((this.average() ?? 0) / 2, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  );
  protected readonly label = computed(() =>
    this.i18n.t('rated_by', { n: this.figure(), count: this.reviews() }, this.reviews()),
  );
}
