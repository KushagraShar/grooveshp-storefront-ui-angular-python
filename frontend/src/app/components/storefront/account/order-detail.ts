import { Component, computed, input, signal } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { log } from '@core/log';
import { TranslatedText } from '@core/translated-text';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiModal } from '@ui/modal/modal';
import { useToast } from '@ui/toast/use-toast';
import type { OrderCancelError, OrderCancelErrorType } from '@shared/openapi/types.gen';
import { AccountPageHeader } from '@app/components/account/page-header';
import { CheckoutStillChecking } from '@app/components/checkout/still-checking';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { OrderParcel } from '@app/components/order/parcel';
import { OrderPayNow } from '@app/components/order/pay-now';
import { OrderProgress } from '@app/components/order/progress';
import { OrderSpecimenButton } from '@app/components/order/specimen-button';
import { OrderWithdrawal } from '@app/components/order/withdrawal';
import { ShopTime } from '@app/components/shop-time';
import { useApiError } from '@app/composables/use-api-error';
import { useOrder } from '@app/composables/use-order';
import { useOrderDetail } from '@app/composables/use-order-detail';
import { useOrderInvoice } from '@app/composables/use-order-invoice';
import { useOrderParcel } from '@app/composables/use-order-parcel';
import { usePaymentMethod } from '@app/composables/use-payment-method';
import { useReorder } from '@app/composables/use-reorder';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DIALOG_UI } from '@app/utils/dialog';
import { isOrderPaid, offersPaymentLink } from '@app/utils/order-payment';
import { estimatedDeliveryOf } from '@app/utils/order-status';
import { addressLine, joinStreetNumber } from '@app/utils/street-number';
import { MESSAGES } from './order-detail.i18n';

const HISTORY_TITLE_KEYS: Record<string, string> = {
  CREATED: 'history.created',
  STATUS: 'history.status',
  PAYMENT: 'history.payment',
  SHIPPING: 'history.shipping',
  REFUND: 'history.refund',
};

// What a typed cancel refusal tells the shopper; one entry per type
// Django can send, so a new one fails the typecheck until it has words.
const CANCEL_REFUSAL_KEYS = {
  parcel_with_courier: 'cancel.error_with_courier',
  courier_unreachable: 'cancel.error_courier_unreachable',
} satisfies Record<OrderCancelErrorType, string>;

interface TimelineEntry {
  key: string;
  date: string;
  title: string;
  description: string;
}

const CARD = 'rounded-[1.25rem] bg-default p-6 ring ring-default';

/**
 * One order, as the boards draw it: how far it has come, one timeline
 * of what happened to it — the store's own steps and the carrier's
 * scans, newest first — beside where it is going, then its items and
 * totals, the invoice details and the payment.
 *
 * While the order is on its way the timeline opens with its estimated
 * delivery, the date Django fixed at placement.
 */
@Component({
  selector: 'app-storefront-account-order-detail',
  imports: [
    AccountPageHeader,
    CheckoutStillChecking,
    ImgWithFallback,
    OrderParcel,
    OrderPayNow,
    OrderProgress,
    OrderSpecimenButton,
    OrderWithdrawal,
    ShopTime,
    TranslatedText,
    UiAlert,
    UiAttrs,
    UiBadge,
    UiButton,
    UiIcon,
    UiModal,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './order-detail.html',
})
export class StorefrontAccountOrderDetail {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly isOrderPaid = isOrderPaid;
  protected readonly joinStreetNumber = joinStreetNumber;
  protected readonly DIALOG_UI = DIALOG_UI;
  protected readonly String = String;
  protected readonly CARD = CARD;

  protected readonly state = asyncSetup(async (scope) => {
    const i18n = useStoreI18n('components/Storefront/Account/OrderDetail', MESSAGES);
    const { t, n, locale } = i18n;
    const toast = useToast();
    const { notify } = useApiError();
    const { orderId, order, refresh: refreshOrder, stale, stillChecking } = await useOrderDetail();
    const localePath = scope(() => useLocalePath());
    scope(() => useHead({ title: () => t('title', { id: orderId }) }));
    const { cancelOrder } = scope(() => useOrder());
    const { reorder, reordering } = scope(() => useReorder());
    // Buying an order again needs a cart: a browse-only store has none.
    const cartEnabled = scope(() => useStoreFeature('cart'));
    const { getPaymentMethodName } = scope(() => usePaymentMethod());
    const { parcel } = scope(() => useOrderParcel(order));
    /**
     * The store's own steps (Django curates them: creation and the status,
     * payment, shipping and refund transitions) and the carrier's scans,
     * merged and newest first.
     */
    const timeline = computed<TimelineEntry[]>(() => {
      const value = order();
      if (!value) return [];
      const history = (value.orderTimeline ?? [])
        .filter((entry) => Boolean(entry.timestamp))
        .map((entry, index) => {
          const key = entry.changeType ? HISTORY_TITLE_KEYS[entry.changeType] : undefined;
          return {
            key: `history-${index}`,
            date: entry.timestamp!,
            title: key ? t(key) : (entry.changeType ?? ''),
            description: entry.description ?? '',
          };
        });
      return [...history, ...(parcel()?.scans ?? [])].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    });
    const estimatedDelivery = computed(() => estimatedDeliveryOf(order()));
    /** Where the parcel is delivered; one that is collected says where itself. */
    const deliveryAddress = computed(() => {
      const value = order();
      const address = value && !parcel()?.point ? addressLine(value) : '';
      return value && address ? { name: `${value.firstName} ${value.lastName}`, address } : null;
    });
    const totals = computed(() => {
      const breakdown = order()?.pricingBreakdown;
      if (!breakdown) return [];
      const discounts = (breakdown.discount ?? 0) + (breakdown.loyaltyDiscount ?? 0);
      // A gift card pays part of the order: its own line, not a discount.
      const giftCard = breakdown.giftCardAmount ?? 0;
      return [
        { key: 'subtotal', label: t('totals.subtotal'), value: n(breakdown.itemsSubtotal ?? 0, 'currency') },
        ...(discounts > 0
          ? [{ key: 'discounts', label: t('totals.discounts'), value: `−${n(discounts, 'currency')}` }]
          : []),
        ...(giftCard > 0
          ? [{ key: 'gift_card', label: t('totals.gift_card'), value: `−${n(giftCard, 'currency')}` }]
          : []),
        {
          key: 'delivery',
          label: t('totals.delivery'),
          value: breakdown.shippingCost ? n(breakdown.shippingCost, 'currency') : t('totals.free'),
        },
        ...(breakdown.paymentMethodFee
          ? [{ key: 'fee', label: t('totals.payment_fee'), value: n(breakdown.paymentMethodFee, 'currency') }]
          : []),
      ];
    });
    const paymentLabel = computed(() => (order()?.payWayKey ? getPaymentMethodName(order()!.payWayKey) : ''));
    // Django answers 0 when the program is off, but the feature gates the
    // line here too, like every other loyalty surface.
    const loyaltyEnabled = scope(() => useStoreFeature('loyalty'));
    const pointsToEarn = computed(() => (loyaltyEnabled() ? (order()?.loyaltyPointsToEarn ?? 0) : 0));
    const alert = computed(() => {
      const value = order();
      if (!value) return null;
      if (value.status === 'CANCELED') {
        return {
          color: 'error' as const,
          icon: 'i-lucide-circle-x',
          title: t('alert.canceled'),
          description: value.cancellation?.reason?.trim() || t('alert.canceled_description'),
        };
      }
      // Cash on delivery owes its whole total until the courier collects
      // it: an unpaid remainder is news only for an online payment. One that
      // can still be paid here says so itself, with its button (`OrderPayNow`).
      const remaining = value.pricingBreakdown?.remainingAmount;
      if (remaining && remaining > 0 && value.isOnlinePayment && !offersPaymentLink(value)) {
        return {
          color: 'warning' as const,
          icon: 'i-lucide-credit-card',
          title: t('alert.payment_pending'),
          description: t('alert.payment_pending_description', { amount: n(remaining, 'currency') }),
        };
      }
      return null;
    });
    const cancelOpen = signal(false);
    const canceling = signal(false);
    async function confirmCancel() {
      if (!order()?.canBeCanceled || canceling()) return;
      canceling.set(true);
      try {
        await cancelOrder(order()!.id);
        cancelOpen.set(false);
        await refreshOrder();
        toast.add({ title: t('cancel.success'), color: 'success', icon: 'i-lucide-circle-check' });
      } catch (error) {
        const status = (error as { status?: number })?.status;
        const refusal = (error as { data?: OrderCancelError })?.data?.error?.type;
        log.error({ action: 'order:cancel', status, refusal, error });
        // The order moved on since the page loaded (or someone else
        // canceled it): show its real state. A typed refusal is its own
        // reason, with what to do instead: contact the store about a parcel
        // the courier already has, or try again when the courier gave no
        // answer (a 503, so the order is not refetched).
        const moved = status === 409 || status === 400;
        notify('order:cancel', error, {
          title: t('cancel.error_title'),
          reason: refusal ? t(CANCEL_REFUSAL_KEYS[refusal]) : undefined,
          fallback: moved ? t('cancel.error_moved') : t('cancel.error_description'),
        });
        if (moved) {
          cancelOpen.set(false);
          await refreshOrder();
        }
      } finally {
        canceling.set(false);
      }
    }
    const { fetching: fetchingInvoice, open: openOrderInvoice } = scope(() => useOrderInvoice());
    async function openInvoice() {
      if (!order()?.id) return;
      const outcome = await openOrderInvoice(order()!.id);
      if (outcome.kind === 'missing') {
        toast.add({ title: t('invoice.error_title'), description: t('invoice.error_missing'), color: 'error' });
      } else if (outcome.kind === 'failed') {
        notify('order:invoice', outcome.error, {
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
      orderId,
      order,
      refreshOrder,
      stale,
      stillChecking,
      localePath,
      reorder,
      reordering,
      cartEnabled,
      parcel,
      timeline,
      estimatedDelivery,
      deliveryAddress,
      totals,
      paymentLabel,
      pointsToEarn,
      alert,
      cancelOpen,
      canceling,
      confirmCancel,
      fetchingInvoice,
      openInvoice,
    };
  });
}
