import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { UiLink } from '@ui/link/link';
import type { CartQuote, CartQuoteRequestRequest } from '@shared/openapi/types.gen';
import { useCartShippingFrom } from '@app/composables/use-cart-shipping-from';
import { usePaymentMethod } from '@app/composables/use-payment-method';
import { usePromotionOffer } from '@app/composables/use-promotion-offer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { CheckoutGiftItem } from './gift-item';
import { MESSAGES } from './sidebar.i18n';

/**
 * The checkout's order summary, as the boards draw it: "Your order" with
 * "Edit" back to the cart, the lines, the product the checkout offers to
 * add, the coupon / gift-card / points
 * fields the page puts in, then the charges — subtotal, each offer by
 * name, free gifts, points and gift cards, the delivery (the cheapest
 * estimate from `useCartShippingFrom` — or "Calculated next" when none is
 * available — until a method is chosen, then the quote's price) and the
 * pay way's fee on the payment
 * page — and the total. Every figure is Django's quote (`useCheckoutQuote`),
 * the one the page's "Pay …" button names and the order is placed at;
 * until the quote prices the delivery and the pay way, the total is
 * "at payment" rather than a sum worked out here.
 *
 * A plain `<div>`, not an `<aside>`: the checkout layout renders it
 * inside `<main>`, and a landmark nested in a landmark is an axe error;
 * it summarises the form beside it rather than being tangential to it.
 */
@Component({
  selector: 'app-checkout-sidebar',
  imports: [CheckoutGiftItem, NgTemplateOutlet, UiAlert, UiBadge, UiButton, UiLink],
  host: { 'data-host': '' },
  templateUrl: './sidebar.html',
})
export class CheckoutSidebar {
  /** The checkout's quote, `null` until Django answered one. */
  readonly quote = input.required<CartQuote | null>();

  /** Whether a delivery method is chosen, so its price counts. */
  readonly includeShipping = input.required<boolean>();

  /**
   * The choices the quote priced (`useCheckoutQuote`'s `quotedFor`): the
   * fee row is named after its pay way and the points row counts its
   * points, so a selection the next quote has not priced yet never labels
   * this quote's figure.
   */
  readonly quotedFor = input<CartQuoteRequestRequest | null>();

  /** Why Django refused the quote, said where the total would be; `null` while it answers. */
  readonly quoteRefusal = input<string | null>();

  /** The country the form names (alpha-2): the delivery estimate shows only for the country it was priced for. */
  readonly shippingCountry = input<string>();

  /** Ask for the quote again with the same choices. */
  readonly retryQuote = output<void>();

  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly Number = Number;

  protected readonly vm = setup(() => {
    const { t, n } = useStoreI18n('components/Checkout/Sidebar', MESSAGES);
    const localePath = useLocalePath();
    const { cart } = useCartStore();
    const { getPaymentMethodName } = usePaymentMethod();
    const { rejectionMessage } = usePromotionOffer();
    const { from: shippingFrom, free: shippingEstimateFree } = useCartShippingFrom({
      country: () => this.shippingCountry(),
    });
    const shipping = computed(() => this.quote()?.shipping?.price ?? null);
    const paymentFee = computed(() => this.quote()?.paymentMethodFee?.amount ?? 0);
    const loyaltyDiscount = computed(() => this.quote()?.loyaltyDiscount ?? 0);
    const giftCardAmount = computed(() => this.quote()?.giftCardAmount ?? 0);
    // The pay way the quote priced. One without a key in this language
    // (parler allows a blank one) is named generically.
    const payWayName = computed(() => {
      const key = this.quote()?.payWays?.find((row) => row.id === this.quotedFor()?.payWayId)?.key;
      return key ? getPaymentMethodName(key) : t('pay_way_fee');
    });
    const minus = (amount: number) => `−${n(amount, 'currency')}`;
    return {
      t,
      n,
      localePath,
      cart,
      rejectionMessage,
      shippingFrom,
      shippingEstimateFree,
      shipping,
      paymentFee,
      loyaltyDiscount,
      giftCardAmount,
      payWayName,
      minus,
    };
  });
}
