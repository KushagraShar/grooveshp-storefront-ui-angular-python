import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { LinkTo } from '@ui/link/link-to';
import type { PromotionProductRef } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';

/**
 * A product an offer points at — the gift it hands over, or one of the
 * items it discounts.
 *
 * Always carries the NAME beside the thumbnail. An image-only chip
 * looks deliberate right up until a product has no image, at which
 * point `ImgWithFallback` substitutes a transparent placeholder and the
 * shopper is left with an unexplained empty square.
 */
@Component({
  selector: 'app-webside-offers-product-chip',
  imports: [ImgWithFallback, LinkTo],
  host: { 'data-host': '' },
  templateUrl: './product-chip.html',
})
export class WebsideOffersProductChip {
  readonly product = input.required<PromotionProductRef>();

  protected readonly localePath = useLocalePath();
}
