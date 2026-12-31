import { Component, input } from '@angular/core';
import { useId } from '@core/id';
import type { ReviewAnswer } from '@shared/openapi/types.gen';
import { ShopTime } from '@app/components/shop-time';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './answer.i18n';
import { ProductReviewsText } from './text';

/**
 * The store's answer to a review, under the customer's own words wherever the
 * review shows: signed with the store's name, dated, and said to be edited
 * when its text changed. Django serves one only while the review is approved.
 *
 * It is a named group, so a screen reader does not read it as part of the
 * review, and plain text whose line breaks are the store's.
 */
@Component({
  selector: 'app-product-reviews-answer',
  imports: [ProductReviewsText, ShopTime],
  host: { 'data-host': '' },
  templateUrl: './answer.html',
})
export class ProductReviewsAnswer {
  readonly answer = input.required<ReviewAnswer>();

  protected readonly i18n = useStoreI18n('components/Product/Reviews/Answer', MESSAGES);
  protected readonly headingId = useId();
}
