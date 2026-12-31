import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { TranslatedText } from '@core/translated-text';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiTimeline } from '@ui/timeline/timeline';
import { useToast } from '@ui/toast/use-toast';
import type { OrderItemDetail } from '@shared/openapi/types.gen';
import { AccountSignupForm } from '@app/components/account/signup/form';
import { BlogPostCard } from '@app/components/blog/post/card';
import { CheckoutPayWayNote } from '@app/components/checkout/pay-way-note';
import { CheckoutStillChecking } from '@app/components/checkout/still-checking';
import { CheckoutSuccessAccount } from '@app/components/checkout/success-account';
import { CheckoutSuccessPushOffer } from '@app/components/checkout/success-push-offer';
import { CheckoutSuccessSignIn } from '@app/components/checkout/success-sign-in';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { OrderParcel } from '@app/components/order/parcel';
import { OrderPayNow } from '@app/components/order/pay-now';
import { OrderSpecimenButton } from '@app/components/order/specimen-button';
import { ShopTime } from '@app/components/shop-time';
import { useApiError } from '@app/composables/use-api-error';
import { useCheckoutSuccess } from '@app/composables/use-checkout-success';
import { useOrderInvoice } from '@app/composables/use-order-invoice';
import { useOrderParcel } from '@app/composables/use-order-parcel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { estimatedDeliveryOf, orderStepsReached } from '@app/utils/order-status';
import { MESSAGES } from './checkout-success.i18n';

/**
 * What the payment did, said only to a shopper arriving from checkout,
 * and only once the provider's answer is in: a direct revisit claims no
 * state it has not just checked.
 */
type PaymentState = 'verifying' | 'completed' | 'failed' | 'on_delivery' | 'processing';

const FAILED_PAYMENT_STATUSES = ['failed', 'canceled'];

/**
 * The order confirmation, as the boards draw it: a thank-you with the
 * order number and where the receipt went, the payment's state while the
 * provider confirms it, what happens next, the order's summary and the
 * ways on — the order page, more shopping, the invoice — then a few of
 * the store's guides while the parcel is on its way.
 *
 * The last step carries the order's `estimatedDelivery` (a date Django
 * fixed at placement) while the order is still on its way. The webside
 * webside tree keeps its own copy of this page.
 */
@Component({
  selector: 'app-storefront-checkout-success',
  imports: [
    AccountSignupForm,
    BlogPostCard,
    CheckoutPayWayNote,
    CheckoutStillChecking,
    CheckoutSuccessAccount,
    CheckoutSuccessPushOffer,
    CheckoutSuccessSignIn,
    ImgWithFallback,
    OrderParcel,
    OrderPayNow,
    OrderSpecimenButton,
    ShopTime,
    TranslatedText,
    UiAlert,
    UiAttrs,
    UiButton,
    UiContainer,
    UiIcon,
    UiSlot,
    UiTimeline,
  ],
  host: { 'data-host': '' },
  templateUrl: './checkout-success.html',
})
export class StorefrontCheckoutSuccess {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly state = asyncSetup(async (scope) => {
    const i18n = useStoreI18n('components/Storefront/CheckoutSuccess', MESSAGES);
    const { t, n, locale } = i18n;
    const { loggedIn } = useUserSession();
    const toast = useToast();
    const localePath = useLocalePath();
    const {
      orderUUID,
      order,
      orderItems,
      paymentStatus,
      isPaid,
      isCollectedOnDelivery,
      paymentMethodLabel,
      amountDue,
      fromCheckout,
      sessionVerified,
      verifyingSession,
      offersPayment,
      reloadOrder,
      recommendedPostsList,
      signInRequired,
      stillChecking,
      offersAccount,
      confirmationNote,
    } = await useCheckoutSuccess({ guideCount: 3 });
    const paymentState = computed<PaymentState | null>(() => {
      if (!fromCheckout()) return null;
      if (verifyingSession()) return 'verifying';
      if (!sessionVerified()) return null;
      if (isPaid()) return 'completed';
      if (FAILED_PAYMENT_STATUSES.includes(paymentStatus().toLowerCase())) return 'failed';
      // Checked BEFORE "processing": a collect-on-delivery order is not
      // awaiting a confirmation at all. It stays PENDING by design until the
      // carrier remits (measured ACS lag ~4 days), so the amber "payment is
      // processing" would sit there for days about an order nobody has been
      // asked to pay for yet.
      if (isCollectedOnDelivery()) return 'on_delivery';
      return 'processing';
    });
    const PAYMENT_ALERT = {
      verifying: { color: 'info', icon: 'i-lucide-refresh-cw', class: undefined },
      completed: { color: 'success', icon: 'i-lucide-check', class: undefined },
      failed: { color: 'error', icon: 'i-lucide-triangle-alert', class: undefined },
      // The board's lime: the order is in, nothing is wrong, money comes later.
      on_delivery: { color: 'neutral', icon: 'i-lucide-banknote', class: 'bg-(--ui-volt-soft) text-highlighted' },
      processing: { color: 'warning', icon: 'i-lucide-clock', class: undefined },
    } as const;
    const paymentAlert = computed(() => {
      const state = paymentState();
      if (!state) return null;
      return {
        ...PAYMENT_ALERT[state],
        title: t(state === 'verifying' ? 'verifying.payment' : `payment.${state}.title`),
        description:
          state === 'verifying'
            ? t('verifying.description')
            : state === 'on_delivery'
              ? t('payment.on_delivery.description', { amount: n(amountDue(), 'currency') })
              : t(`payment.${state}.description`),
      };
    });
    const { carrier, parcel } = scope(() => useOrderParcel(order));
    /**
     * What happens next, from the order's status (`ORDER_FLOW`). A
     * collect-on-delivery order is paid on its last step, so it has no
     * payment step of its own; every other order's payment comes before it
     * is prepared. Each step is done once the order has passed it.
     */
    const steps = computed(() => {
      const reached = orderStepsReached(order()?.status);
      const collected = isCollectedOnDelivery();
      return [
        { value: 'received', done: true, description: '' },
        ...(collected ? [] : [{ value: 'payment', done: isPaid(), description: paymentMethodLabel() }]),
        { value: 'preparing', done: reached >= 3, description: '' },
        { value: 'shipped', done: reached >= 3, description: carrier() },
        {
          value: parcel()?.point ? 'ready_for_pickup' : 'delivered',
          done: reached >= 4,
          description: collected ? t('steps.pay_there', { amount: n(amountDue(), 'currency') }) : '',
          estimate: estimatedDeliveryOf(order()),
        },
      ];
    });
    const timeline = computed(() =>
      steps().map((step) => ({
        value: step.value,
        title: t(`steps.${step.value}`),
        description: step.description,
        estimate: 'estimate' in step ? step.estimate : null,
        icon: step.done ? 'i-lucide-check' : undefined,
      })),
    );
    /** The last step done: `ui-timeline` marks it and every step before it. */
    const lastDone = computed(() => steps().findLastIndex((step) => step.done));
    const totals = computed(() => {
      const breakdown = order()?.pricingBreakdown;
      if (!breakdown) return [];
      const discounts = (breakdown.discount ?? 0) + (breakdown.loyaltyDiscount ?? 0);
      // A gift card pays part of the order: its own line, not a discount.
      const giftCard = breakdown.giftCardAmount ?? 0;
      return [
        ...(discounts > 0
          ? [{ key: 'discounts', label: t('totals.discounts'), value: `−${n(discounts, 'currency')}`, saving: true }]
          : []),
        ...(giftCard > 0
          ? [{ key: 'gift_card', label: t('totals.gift_card'), value: `−${n(giftCard, 'currency')}`, saving: true }]
          : []),
        {
          key: 'delivery',
          label: t('totals.delivery'),
          value: breakdown.shippingCost ? n(breakdown.shippingCost, 'currency') : t('totals.free'),
          saving: false,
        },
        ...(breakdown.paymentMethodFee
          ? [
              {
                key: 'fee',
                label: t('totals.payment_fee'),
                value: n(breakdown.paymentMethodFee, 'currency'),
                saving: false,
              },
            ]
          : []),
      ];
    });
    const nameOf = (item: OrderItemDetail) => item.productName;
    const { fetching: fetchingInvoice, open: openOrderInvoice } = scope(() => useOrderInvoice());
    const { notify } = scope(() => useApiError());
    async function openInvoice() {
      if (!order()?.id) return;
      const outcome = await openOrderInvoice(order()!.id, orderUUID);
      if (outcome.kind === 'missing') {
        toast.add({ title: t('invoice.error_title'), description: t('invoice.error_missing'), color: 'error' });
      } else if (outcome.kind === 'failed') {
        notify('checkout-success:invoice', outcome.error, {
          title: t('invoice.error_title'),
          fallback: t('invoice.error_description'),
        });
      }
    }
    return {
      i18n,
      t,
      n,
      locale,
      loggedIn,
      localePath,
      orderUUID,
      order,
      orderItems,
      isPaid,
      amountDue,
      offersPayment,
      reloadOrder,
      recommendedPostsList,
      signInRequired,
      stillChecking,
      offersAccount,
      confirmationNote,
      paymentState,
      paymentAlert,
      parcel,
      timeline,
      lastDone,
      totals,
      nameOf,
      fetchingInvoice,
      openInvoice,
    };
  });
}
