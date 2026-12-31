import { Component, computed, input, output } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import type { ProductPromotion } from '@shared/openapi/types.gen';
import { usePromotionOffer } from '@app/composables/use-promotion-offer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ProductOfferPrice } from './offer-price';
import { MESSAGES } from './offer-row.i18n';

/**
 * One offer in the product page's offer card: how it is claimed, what
 * it is called, what it gives and on what terms.
 *
 * A row, not a card: the panel sits under the buy button, so each offer
 * gets one scannable line. A coupon leads with its code, which is what
 * the shopper carries to checkout; an automatic promotion leads with its
 * name, since there is nothing to type. What else a row may say is one rule
 * for every design (`usePromotionOffer`'s `onProduct`).
 */
@Component({
  selector: 'app-product-offer-row',
  imports: [ProductOfferPrice, UiBadge, UiButton],
  host: { 'data-host': '' },
  templateUrl: './offer-row.html',
})
export class ProductOfferRow {
  readonly offer = input.required<ProductPromotion>();
  readonly clipboardSupported = input.required<boolean>();

  readonly copied = output<string>();

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/Product/OfferRow', MESSAGES);
  private readonly promotionOffer = usePromotionOffer();
  private readonly says = computed(() => this.promotionOffer.onProduct(this.offer()));

  /** A coupon leads with its code, any other with its name, or with what it is where the name may not be said. */
  protected readonly title = computed(() => this.offer().code ?? this.says().name ?? this.i18n.t('in_cart'));

  protected readonly detail = computed(() =>
    [
      this.offer().code && this.says().name,
      // A code's own row says what it gives once it says the price with it.
      (!this.offer().code || this.offer().price !== null) && this.says().claim,
      this.says().outdone,
      ...this.says().conditions,
      this.promotionOffer.expiry(this.offer().endsAt),
    ]
      .filter(Boolean)
      .join(' · '),
  );
}
