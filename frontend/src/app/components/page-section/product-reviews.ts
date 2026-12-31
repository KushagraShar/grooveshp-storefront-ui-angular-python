import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { ProductReviewsSection } from '@app/components/product/reviews/section';
import { useProductPage } from '@app/composables/use-product-page';
import { PageSectionBand } from './band';

/** The reviews of the product the page is of (`product_reviews`); nothing while the store has reviews off. */
@Component({
  selector: 'app-page-section-product-reviews',
  imports: [PageSectionBand, ProductReviewsSection, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './product-reviews.html',
})
export class PageSectionProductReviews {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly productPage = useProductPage();
}
