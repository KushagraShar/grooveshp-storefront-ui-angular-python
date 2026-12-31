import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { ProductPromotion } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './offer-price.i18n';
import { ProductPricePerUnit } from './price-per-unit';
import { ProductPriorPrice } from './prior-price';

/**
 * What one piece of the product costs with an offer, on the offer's row of the
 * product's page. An offer that asks for nothing more is a price reduction, so
 * the lowest price of the 30 days before it began stands beside its price (EU
 * Omnibus rule), and the price of a kilogram, a litre and so on beside both.
 * Django works all of them out: where it gives no earlier price, none may be
 * announced and the price stands alone.
 *
 * One component for every design: `attrs` give the price its size.
 */
@Component({
  selector: 'app-product-offer-price',
  imports: [ProductPricePerUnit, ProductPriorPrice, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './offer-price.html',
})
export class ProductOfferPrice {
  readonly offer = input.required<ProductPromotion>();

  /** The offer's own `price`, where it has one. */
  readonly price = input.required<number>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Product/OfferPrice', MESSAGES);
}
