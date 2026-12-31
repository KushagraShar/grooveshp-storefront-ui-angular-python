import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input, output } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { UiIcon } from '@ui/icon/icon';
import type { CartQuote, CartQuoteRequestRequest } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useCartShippingFrom } from '@app/composables/use-cart-shipping-from';
import { usePaymentMethod } from '@app/composables/use-payment-method';
import { usePromotionOffer } from '@app/composables/use-promotion-offer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { getShippingMethodMeta, resolveShippingLogo } from '@app/utils/shipping-methods';
import type { ShippingMethodKey } from '@app/utils/shipping-methods';
import { WebsideCheckoutGiftItem } from './gift-item';
import { MESSAGES } from './sidebar.i18n';

@Component({
  selector: 'app-webside-checkout-sidebar',
  imports: [
    ImgWithFallback,
    NgTemplateOutlet,
    UiAlert,
    UiBadge,
    UiButton,
    UiCard,
    UiIcon,
    UiSlot,
    WebsideCheckoutGiftItem,
  ],
  host: { 'data-host': '' },
  templateUrl: './sidebar.html',
})
export class WebsideCheckoutSidebar {
  // The checkout's quote (``useCheckoutQuote``), ``null`` until Django
  // answered one. Every figure below is its own: the rows, and the
  // total the order is placed at, which reads "at payment" until the
  // quote prices the delivery and the pay way.
  readonly quote = input<CartQuote | null, CartQuote | null | undefined>(null, {
    transform: orDefault<CartQuote | null>(null),
  });

  // Whether a delivery method is chosen, so its quoted price counts
  // instead of the cheapest-delivery estimate.
  readonly includeShipping = input.required<boolean>();

  // The country the form names (alpha-2): the delivery estimate shows
  // only for the country it was priced for.
  readonly shippingCountry = input<string, string | undefined>('', { transform: orDefault<string>('') });

  // Why Django refused the quote, said where the total would be; ``null``
  // while it answers.
  readonly quoteRefusal = input<string | null, string | null | undefined>(null, {
    transform: orDefault<string | null>(null),
  });

  // The choices the quote priced (``useCheckoutQuote``'s ``quotedFor``):
  // the fee row is named after its pay way, never after a selection the
  // next quote has not priced yet.
  readonly quotedFor = input<CartQuoteRequestRequest | null, CartQuoteRequestRequest | null | undefined>(null, {
    transform: orDefault<CartQuoteRequestRequest | null>(null),
  });

  // Selected shipping method context — surfaced as a "selected"
  // callout on the payment step so the shopper can verify what
  // they picked at step 2 without scrolling back. Pass ``null`` (or
  // omit) on earlier steps to hide the alert.
  readonly shippingSummary = input<
    {
      method: ShippingMethodKey;
      lockerName?: string | null;
      lockerId?: string | null;
      lockerAddress?: string | null;
      /**
       * Operator-uploaded logo media path from ``/api/v1/shipping/options``.
       * Pass ``ShippingOption.logoPath`` here so the summary mirrors
       * the picker. Falls back to the bundled per-method default
       * when null/undefined.
       */
      logoPath?: string | null;
    } | null,
    | {
        method: ShippingMethodKey;
        lockerName?: string | null;
        lockerId?: string | null;
        lockerAddress?: string | null;
        /**
         * Operator-uploaded logo media path from ``/api/v1/shipping/options``.
         * Pass ``ShippingOption.logoPath`` here so the summary mirrors
         * the picker. Falls back to the bundled per-method default
         * when null/undefined.
         */
        logoPath?: string | null;
      }
    | null
    | undefined
  >(null, {
    transform: orDefault<{
      method: ShippingMethodKey;
      lockerName?: string | null;
      lockerId?: string | null;
      lockerAddress?: string | null;
      /**
       * Operator-uploaded logo media path from ``/api/v1/shipping/options``.
       * Pass ``ShippingOption.logoPath`` here so the summary mirrors
       * the picker. Falls back to the bundled per-method default
       * when null/undefined.
       */
      logoPath?: string | null;
    } | null>(null),
  });

  /** Ask for the quote again with the same choices. */
  readonly retryQuote = output<void>();

  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly Number = Number;

  protected readonly vm = setup(() => {
    const { $i18n } = useApp();
    const cartStore = useCartStore();
    const { cart } = cartStore;
    const localePath = useLocalePath();
    const { t } = useStoreI18n('components/variants/webside/Checkout/Sidebar', MESSAGES);
    const { getPaymentMethodName } = usePaymentMethod();
    const { rejectionMessage } = usePromotionOffer();
    const { from: shippingFrom, free: shippingEstimateFree } = useCartShippingFrom({
      country: () => this.shippingCountry(),
    });
    const shippingSummaryView = computed(() => {
      const summary = this.shippingSummary();
      if (!summary) return null;
      const meta = getShippingMethodMeta(summary.method);
      const titleKey = `shipping_method_label.${summary.method}`;
      return {
        icon: meta.icon,
        logo: resolveShippingLogo(summary.logoPath),
        title: t(titleKey),
        lockerName: summary.lockerName ?? null,
        lockerId: summary.lockerId ?? null,
        lockerAddress: summary.lockerAddress ?? null,
      };
    });
    // The quote's rows. Before a delivery method is chosen, the shipping
    // row shows Django's cheapest-delivery estimate (``useCartShippingFrom``)
    // or "Calculated next" when none is available.
    const appliedPromotions = computed(() => this.quote()?.appliedPromotions ?? []);
    const effectiveShippingPrice = computed(() => this.quote()?.shipping?.price ?? null);
    const payWayCost = computed(() => this.quote()?.paymentMethodFee?.amount ?? 0);
    const loyaltyDiscount = computed(() => this.quote()?.loyaltyDiscount ?? 0);
    const giftCardAmount = computed(() => this.quote()?.giftCardAmount ?? 0);
    const checkoutTotal = computed(() => this.quote()?.amountDue ?? null);
    // The pay way the quote priced. One without a key in this language
    // (parler allows a blank one) is named generically.
    const payWayName = computed(() => {
      const key = this.quote()?.payWays?.find((row) => row.id === this.quotedFor()?.payWayId)?.key;
      return key ? getPaymentMethodName(key) : t('pay_way_fee');
    });
    return {
      $i18n,
      cart,
      localePath,
      t,
      rejectionMessage,
      shippingFrom,
      shippingEstimateFree,
      shippingSummaryView,
      appliedPromotions,
      effectiveShippingPrice,
      payWayCost,
      loyaltyDiscount,
      giftCardAmount,
      checkoutTotal,
      payWayName,
    };
  });
}
