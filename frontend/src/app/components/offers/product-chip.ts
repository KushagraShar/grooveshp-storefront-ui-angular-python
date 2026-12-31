import { booleanAttribute, Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { LinkTo } from '@ui/link/link-to';
import type { PromotionProductRef } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';

/**
 * A product an offer points at — the gift it hands over, or one of the
 * items it discounts — as a thumbnail tile that opens the product.
 *
 * The tile alone names itself to a screen reader and on hover; `named`
 * writes the name beside it, for the gift an offer hands over, where
 * the shopper should read what they get. An image-only tile looks
 * deliberate right up until a product has no image, which is why the
 * name is always in the link.
 */
@Component({
  selector: 'app-offers-product-chip',
  imports: [ImgWithFallback, LinkTo],
  host: { 'data-host': '' },
  templateUrl: './product-chip.html',
})
export class OffersProductChip {
  readonly product = input.required<PromotionProductRef>();

  /** Show the product's name beside its thumbnail. */
  readonly named = input(false, { transform: booleanAttribute });

  protected readonly localePath = useLocalePath();
}
