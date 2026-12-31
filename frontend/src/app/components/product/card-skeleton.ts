import { Component, input } from '@angular/core';
import { UiPrimitive } from '@ui/core/primitive';
import { orDefault } from '@ui/core/theme';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useStoreFeature } from '@app/composables/use-store-feature';

/**
 * The product card before its data arrives.
 *
 * As tall as the card it stands in for, so the grid does not reflow and the
 * page links under it stay where they are: the same sunken photograph tile,
 * and the card's own rows under it. A row is one line (`1lh`) of the card's
 * text size, with a bar in it. A name takes one line of a wide card, two of a
 * phone's; the rating and the phone's buy button are there where the store
 * has them.
 */
@Component({
  selector: 'app-product-card-skeleton',
  imports: [UiPrimitive, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './card-skeleton.html',
})
export class ProductCardSkeleton {
  readonly as = input<string, string | undefined>('li', { transform: orDefault<string>('li') });
  /** `as`, which a template cannot read by its own name: the word is part of the template language. */
  protected readonly tag = this.as;

  protected readonly productReviewsEnabled = useStoreFeature('productReviews');
  protected readonly cartEnabled = useStoreFeature('cart');
}
