import { Component, input, output } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import type { PublicPromotion } from '@shared/openapi/types.gen';
import type { DataItems } from '@shared/types/builder-data';
import { usePromotionOffer } from '@app/composables/use-promotion-offer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './coupon.i18n';

/**
 * One offer as a coupon, on the homepage's ink offers band.
 *
 * Three things, loudest first: what you save (the figure, in the
 * store's highlight), what it is and on what terms, and the code to
 * take to checkout — copied in one tap. The full card with the products
 * an offer applies to is `/offers`' (`OffersCard`); this one is
 * the teaser that sends a shopper there or straight to the basket.
 *
 * Drawn for the INVERTED surface only, in that surface's own tokens, so
 * it holds in dark mode, where the surface is light.
 */
@Component({
  selector: 'app-offers-coupon',
  imports: [UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './coupon.html',
})
export class OffersCoupon {
  readonly offer = input.required<PublicPromotion | DataItems['promotion']>();
  readonly clipboardSupported = input.required<boolean>();

  readonly copied = output<string>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/Offers/Coupon', MESSAGES);
  protected readonly promotionOffer = usePromotionOffer();
}
