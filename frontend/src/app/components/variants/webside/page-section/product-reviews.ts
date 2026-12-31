import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiSeparator } from '@ui/separator/separator';
import { ProductReviewsSection } from '@app/components/product/reviews/section';
import { WebsideProductBand } from '@app/components/variants/webside/product/band';
import { useProductPage } from '@app/composables/use-product-page';

/** webside's frame around the reviews of the product the page is of, which are the platform's; nothing while the store has reviews off. */
@Component({
  selector: 'app-webside-page-section-product-reviews',
  imports: [ProductReviewsSection, UiSeparator, WebsideProductBand],
  host: { 'data-host': '' },
  templateUrl: './product-reviews.html',
})
export class WebsidePageSectionProductReviews {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly productPage = useProductPage();
}
