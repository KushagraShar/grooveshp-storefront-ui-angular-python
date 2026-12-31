import { Component, computed, input, output } from '@angular/core';
import { useI18n } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import type { ProductPromotion } from '@shared/openapi/types.gen';
import { ProductOfferPrice } from '@app/components/product/offer-price';
import { usePromotionOffer } from '@app/composables/use-promotion-offer';

/**
 * One offer inside the product page's offer panel.
 *
 * Deliberately a row, not a card: the panel sits beside the add-to-cart
 * button, so each offer gets one scannable line — the benefit, what it
 * is called, why it applies here, and how to claim it. What it may say of
 * the first two is one rule for every design (`usePromotionOffer`'s
 * `onProduct`).
 */
@Component({
  selector: 'app-webside-product-offer-row',
  imports: [ProductOfferPrice, UiBadge, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './offer-row.html',
})
export class WebsideProductOfferRow {
  readonly offer = input.required<ProductPromotion>();
  readonly clipboardSupported = input.required<boolean>();

  readonly copied = output<string>();

  protected readonly mounted = useMounted();
  protected readonly i18n = useI18n();
  protected readonly promotionOffer = usePromotionOffer();
  protected readonly says = computed(() => this.promotionOffer.onProduct(this.offer()));
}
