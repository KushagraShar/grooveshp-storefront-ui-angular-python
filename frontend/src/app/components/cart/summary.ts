import { Component, computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import { CheckoutCouponInput } from '@app/components/checkout/coupon-input';
import { CheckoutDeliveryAndPayment } from '@app/components/checkout/delivery-and-payment';
import { CheckoutPointsEarned } from '@app/components/checkout/points-earned';
import { useCartShippingFrom } from '@app/composables/use-cart-shipping-from';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { MESSAGES } from './summary.i18n';

/**
 * The cart page's order summary, as the board draws it: the coupon
 * field, then what the order comes to line by line — subtotal, each
 * offer that took money off, each free gift, delivery — the total with
 * the VAT it already holds, the points it earns, the checkout button, and
 * where the store delivers and how it takes payment
 * (`CheckoutDeliveryAndPayment`).
 *
 * The cart's figures are the server's: the subtotal is the gross
 * `totalPrice`, the offers' amounts come off it, and nothing here
 * recomputes a price. Delivery says "free" when the cart ships free, else
 * "from X", Django's cheapest delivery of the cart (`useCartShippingFrom`);
 * the shopper picks the carrier in checkout, so it stays out of the total.
 */
@Component({
  selector: 'app-cart-summary',
  imports: [CheckoutCouponInput, CheckoutDeliveryAndPayment, CheckoutPointsEarned, UiAlert, UiBadge, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './summary.html',
})
export class CartSummary {
  protected readonly Number = Number;

  protected readonly i18n = useStoreI18n('components/Cart/Summary', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly cartStore = useCartStore();

  // The delivery row: free, from what it costs at the cheapest, or the next step's.
  private readonly cartShippingFrom = useCartShippingFrom();

  protected readonly deliveryText = computed(() => {
    if (this.cartShippingFrom.free()) return this.i18n.t('free');
    if (this.cartShippingFrom.from()) {
      return this.i18n.t('delivery_from', {
        price: this.i18n.n(this.cartShippingFrom.from()!.price, {
          key: 'currency',
          currency: this.cartShippingFrom.from()!.currency,
        }),
      });
    }
    return this.i18n.t('delivery_next');
  });

  protected readonly total = computed(() => this.cartStore.cart()?.payableTotal ?? 0);

  /** "24%" when every line carries one rate; no rate when the lines differ. */
  protected readonly vatRate = computed(() => {
    const rates = new Set((this.cartStore.cart()?.items ?? []).map((item) => Number(item.vatPercent)));
    return rates.size === 1 ? [...rates][0] : null;
  });
}
