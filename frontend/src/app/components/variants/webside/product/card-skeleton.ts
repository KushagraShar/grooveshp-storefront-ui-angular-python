import { Component } from '@angular/core';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useStoreFeature } from '@app/composables/use-store-feature';

/**
 * webside's product card before its data arrives, as tall as the card, so the
 * grid does not reflow and the page links under it stay where they are: the
 * card's own frame, square photograph and rows, and its narrow form on a
 * phone. A row of text is one line (`1lh`) of the card's text size, with a
 * bar in it.
 */
@Component({
  selector: 'app-webside-product-card-skeleton',
  imports: [UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './card-skeleton.html',
})
export class WebsideProductCardSkeleton {
  protected readonly cartEnabled = useStoreFeature('cart');
}
