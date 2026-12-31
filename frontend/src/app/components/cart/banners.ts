import { Component, computed, input } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import { UiIcon } from '@ui/icon/icon';
import type { Cart } from '@shared/openapi/types.gen';
import { OffersProductChip } from '@app/components/offers/product-chip';
import { ShippingFreeShippingNotice } from '@app/components/shipping/free-shipping-notice';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './banners.i18n';

/** Reward products shown per teaser; the banner is a nudge, not a listing. */
const REWARD_CHIP_LIMIT = 3;

/**
 * What the cart page says above its lines: that free delivery has been
 * reached — or, until it is, how far the cart is from it — and, for each
 * offer the cart is just short of, what it would take to unlock: a few
 * euros more, a few more items (a minimum quantity, or the rest of a
 * "2+1" group), or one of the products an offer rewards ("a case bought,
 * its screen protector at -50%"), linked so the shopper can add it.
 *
 * Django sends a teaser only after checking that doing what it says gets
 * the offer granted, so every line here is a promise the cart keeps.
 *
 * Free delivery is the cart's `freeShippingProgress`, Django's cheapest
 * route to it (a carrier's threshold or a free-shipping offer), so no
 * carrier is named and a free-shipping offer is never also a teaser here:
 * `nearMisses` are the cart's `getOfferNearMisses`.
 */
@Component({
  selector: 'app-cart-banners',
  imports: [OffersProductChip, ShippingFreeShippingNotice, UiAlert, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './banners.html',
})
export class CartBanners {
  readonly progress = input.required<Cart['freeShippingProgress']>();
  readonly nearMisses = input.required<Cart['promotionNearMiss']>();

  protected readonly REWARD_CHIP_LIMIT = REWARD_CHIP_LIMIT;

  protected readonly i18n = useStoreI18n('components/Cart/Banners', MESSAGES);
  protected readonly qualified = computed(() => this.progress()?.free === true);
}
