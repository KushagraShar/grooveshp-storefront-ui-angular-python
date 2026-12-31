import { Component, computed, input, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { log } from '@core/log';
import { reactiveState } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiCollapsible } from '@ui/collapsible/collapsible';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiProgress } from '@ui/progress/progress';
import { UiSeparator } from '@ui/separator/separator';
import { UiTimeline } from '@ui/timeline/timeline';
import { useToast } from '@ui/toast/use-toast';
import type { OrderStatus } from '@shared/openapi/types.gen';
import { Anchor } from '@app/components/anchor';
import { CheckoutStillChecking } from '@app/components/checkout/still-checking';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { OrderParcel } from '@app/components/order/parcel';
import { OrderPayNow } from '@app/components/order/pay-now';
import { OrderWithdrawal } from '@app/components/order/withdrawal';
import { ProductRating } from '@app/components/product/rating';
import { ShopTime } from '@app/components/shop-time';
import { Steps } from '@app/components/steps';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { useApiError } from '@app/composables/use-api-error';
import { useDevice } from '@app/composables/use-device';
import { useOrder } from '@app/composables/use-order';
import { useOrderDetail } from '@app/composables/use-order-detail';
import { useOrderInvoice } from '@app/composables/use-order-invoice';
import { useOrderParcel } from '@app/composables/use-order-parcel';
import { usePaymentMethod } from '@app/composables/use-payment-method';
import { useReorder } from '@app/composables/use-reorder';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { isOrderPaid, offersPaymentLink } from '@app/utils/order-payment';
import { estimatedDeliveryOf } from '@app/utils/order-status';
import { addressLine, joinStreetNumber } from '@app/utils/street-number';
import { MESSAGES } from './order-detail.i18n';

// Map raw OrderHistory.change_type values to user-friendly i18n
// labels. The customer-facing payload is already curated by the
// backend (synthetic CREATED + STATUS/PAYMENT/SHIPPING/REFUND
// transitions — operational NOTE rows stay in the admin audit
// log). This map gives each kept type a localised title; the
// per-row description carries the actual transition.
const TIMELINE_TITLE_KEYS: Record<string, string> = {
  CREATED: 'timeline.title.created',
  STATUS: 'timeline.title.status',
  PAYMENT: 'timeline.title.payment',
  SHIPPING: 'timeline.title.shipping',
  REFUND: 'timeline.title.refund',
};

// Happy-path order flow, aligned with Django's `OrderStatus` enum
// (see src/order/enum/status.py + ALLOWED_TRANSITIONS in
// src/order/lifecycle/service.py). Typed as `OrderStatus` so TS errors the moment
// the backend renames or removes one of these values. The remaining
// enum members (CANCELED, RETURNED, REFUNDED) are off-path terminal
// states surfaced via the alert banner / status badge, not the stepper.
const ORDER_STATUS_FLOW = [
  'PENDING',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
] as const satisfies readonly OrderStatus[];

const ORDER_STEP_META: Record<(typeof ORDER_STATUS_FLOW)[number], { titleKey: string; descKey: string; icon: string }> =
  {
    PENDING: { titleKey: 'order_placed', descKey: 'order_placed_desc', icon: 'i-heroicons-shopping-cart' },
    PROCESSING: { titleKey: 'processing', descKey: 'processing_desc', icon: 'i-heroicons-archive-box' },
    SHIPPED: { titleKey: 'shipped', descKey: 'shipped_desc', icon: 'i-heroicons-truck' },
    DELIVERED: { titleKey: 'delivered', descKey: 'delivered_desc', icon: 'i-heroicons-truck' },
    COMPLETED: { titleKey: 'completed', descKey: 'completed_desc', icon: 'i-heroicons-check-circle' },
  };

@Component({
  selector: 'app-webside-storefront-account-order-detail',
  imports: [
    Anchor,
    CheckoutStillChecking,
    ImgWithFallback,
    OrderParcel,
    OrderPayNow,
    OrderWithdrawal,
    ProductRating,
    ShopTime,
    Steps,
    UiAlert,
    UiBadge,
    UiButton,
    UiCard,
    UiCollapsible,
    UiIcon,
    UiProgress,
    UiSeparator,
    UiSlot,
    UiTimeline,
    WebsideAccountAreaPageWrapper,
  ],
  host: { 'data-host': '' },
  templateUrl: './order-detail.html',
})
export class WebsideStorefrontAccountOrderDetail {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly isOrderPaid = isOrderPaid;
  protected readonly Math = Math;
  protected readonly addressLine = addressLine;
  protected readonly joinStreetNumber = joinStreetNumber;
  protected readonly Boolean = Boolean;
  protected readonly estimatedDeliveryOf = estimatedDeliveryOf;
  protected readonly cx = cx;
  protected readonly String = String;

  protected readonly state = asyncSetup(async (scope) => {
    const { $i18n } = useApp();
    const { t, locale } = useStoreI18n('components/variants/webside/Storefront/Account/OrderDetail', MESSAGES);
    // Off, reviews are gone everywhere — the stars on a card with them.
    const productReviewsEnabled = useStoreFeature('productReviews');
    // The one account route with no `title` string of its own: the order
    // number IS the title here, and without this the tab read the store
    // name twice like every other account page.
    const { orderId, order, refresh: refreshOrder, stale, stillChecking } = await useOrderDetail();
    const { parcel } = scope(() => useOrderParcel(order));
    scope(() => useHead({ title: () => `${t('order')} #${orderId}` }));
    const { cancelOrder } = scope(() => useOrder());
    const toast = scope(() => useToast());
    const { notify } = scope(() => useApiError());
    const isCanceling = signal(false);
    const localePath = scope(() => useLocalePath());
    const { productUrl } = scope(() => useUrls());
    const { isMobileOrTablet } = scope(() => useDevice());
    // The shopper's chosen payment method, resolved through the same
    // `payment_methods.*` map the checkout list uses. NOT
    // `order.paymentMethod` — that is the gateway code a payment handler
    // writes (`acs_cod`, `viva_wallet`, `stripe`), which this row showed
    // verbatim to the customer, and which is empty on a COD order until
    // the courier remits.
    const { getPaymentMethodName } = scope(() => usePaymentMethod());
    const paymentMethodLabel = computed(() => (order()?.payWayKey ? getPaymentMethodName(order()!.payWayKey) : ''));
    const orderTimeline = computed(() => {
      if (!order()?.orderTimeline) return [];

      return order()!
        .orderTimeline.filter((item) => Boolean(item.timestamp))
        .map((item) => {
          const titleKey = item.changeType ? TIMELINE_TITLE_KEYS[item.changeType] : undefined;
          return {
            // Raw ISO timestamp — formatted via `app-shop-time` in the
            // `ui-timeline` `date` slot for SSR-safe localised output.
            // The upstream `.filter` guarantees `timestamp` is defined.
            date: item.timestamp!,
            title: titleKey ? t(titleKey) : item.changeType || t('status_change'),
            description: item.description || '',
            icon: getTimelineIcon(item.changeType),
            user: item.user,
          };
        })
        .reverse();
    });
    const pricingItems = computed(() => {
      if (!order()?.pricingBreakdown) return [];

      const breakdown = order()!.pricingBreakdown;
      const items = [];

      if (breakdown.itemsSubtotal) {
        items.push({
          label: t('products'),
          amount: breakdown.itemsSubtotal,
          currency: breakdown.currency || 'EUR',
        });
      }

      if (breakdown.shippingCost) {
        items.push({
          label: t('shipping'),
          amount: breakdown.shippingCost,
          currency: breakdown.currency || 'EUR',
        });
      }

      if (breakdown.paymentMethodFee) {
        items.push({
          label: t('payment_method_fee'),
          amount: breakdown.paymentMethodFee,
          currency: breakdown.currency || 'EUR',
        });
      }

      return items;
    });
    const currentStatusIndex = computed(() => {
      const status = order()?.status;
      if (!status) return 0;
      return ORDER_STATUS_FLOW.indexOf(status as (typeof ORDER_STATUS_FLOW)[number]);
    });
    // CANCELED / RETURNED / REFUNDED are off-path terminal states. The
    // happy-path stepper has no place to render them — keeping it visible
    // with progress=0% confusingly suggests the order is still pending
    // even though the alert banner above announces cancellation/refund.
    // Hide the stepper entirely for these states and rely on the alert.
    const isOffPathTerminalStatus = computed(() => {
      const status = order()?.status;
      if (!status) return false;
      return !(ORDER_STATUS_FLOW as readonly string[]).includes(status);
    });
    const orderSteps = computed(() =>
      ORDER_STATUS_FLOW.map((value, index) => {
        const meta = ORDER_STEP_META[value];
        return {
          title: t(meta.titleKey),
          description: t(meta.descKey),
          icon: meta.icon,
          value,
          completed: index <= currentStatusIndex(),
          active: index === currentStatusIndex(),
        };
      }),
    );
    const orderProgressPercentage = computed(() => {
      const index = currentStatusIndex();
      return index >= 0 ? ((index + 1) / ORDER_STATUS_FLOW.length) * 100 : 0;
    });
    const currentStepValue = computed(() => {
      const status = order()?.status;
      return status && (ORDER_STATUS_FLOW as readonly string[]).includes(status) ? status : ORDER_STATUS_FLOW[0];
    });
    const stepperColor = computed(() => {
      const percentage = orderProgressPercentage();
      if (percentage >= 100) {
        return 'success';
      } else if (percentage >= 75) {
        return 'neutral';
      } else if (percentage >= 25) {
        return 'warning';
      } else {
        return 'info';
      }
    });
    const orderAlert = computed(() => {
      const status = order()?.status?.toLowerCase();

      // Backend emits ``CANCELED`` (US spelling). Accept both spellings
      // defensively so a stray ``CANCELLED`` in historical metadata doesn't
      // silently fall through.
      if (status === 'canceled' || status === 'cancelled') {
        // Surface the operator-supplied cancellation reason when the
        // backend captured one — falls back to the generic copy so we
        // never render an empty-string description.
        const reason = order()?.cancellation?.reason?.trim();
        return {
          show: true,
          color: 'error' as const,
          title: t('order_cancelled'),
          description: reason || t('order_cancelled_desc'),
          icon: 'i-heroicons-x-circle',
        };
      }

      if (status === 'delivered') {
        return {
          show: true,
          color: 'success' as const,
          title: t('order_delivered'),
          description: t('order_delivered_desc'),
          icon: 'i-heroicons-check-circle',
        };
      }

      // ``remainingAmount`` is always positive for cash-on-delivery /
      // bank-transfer orders because the customer paid €0 at checkout
      // by design; the alert is only meaningful for online pay ways
      // where a non-zero remaining balance signals an actual unfinished
      // payment. Suppress for offline pay ways. ``isOnlinePayment``
      // ships from OrderDetailSerializer.get_is_online_payment.
      const remaining = order()?.pricingBreakdown?.remainingAmount;
      // One that can still be paid here says so itself, with its button
      // (`OrderPayNow`).
      if (remaining && remaining > 0 && order()?.isOnlinePayment && !offersPaymentLink(order()!)) {
        return {
          show: true,
          color: 'warning' as const,
          title: t('payment_pending'),
          description: t('payment_pending_desc', { amount: $i18n.n(remaining, 'currency') }),
          icon: 'i-heroicons-credit-card',
        };
      }

      return { show: false, color: 'neutral' as const };
    });
    const sectionsState = reactiveState({
      orderItems: true,
      orderSummary: true,
      shippingInfo: true,
      orderDetails: true,
      orderHistory: true,
    });
    function getTimelineIcon(changeType?: string) {
      switch (changeType?.toLowerCase()) {
        case 'created':
        case 'placed':
          return 'i-heroicons-shopping-cart';
        case 'confirmed':
          return 'i-heroicons-check-circle';
        case 'shipped':
          return 'i-heroicons-truck';
        case 'delivered':
          return 'i-heroicons-check-circle';
        case 'canceled':
        case 'cancelled':
          return 'i-heroicons-x-circle';
        case 'payment':
          return 'i-heroicons-credit-card';
        default:
          return 'i-heroicons-clock';
      }
    }
    function getStatusColor(status?: string): 'success' | 'error' | 'warning' | 'info' | 'neutral' {
      if (!status) return 'neutral';

      switch (status.toUpperCase()) {
        case 'COMPLETED':
        case 'DELIVERED':
          return 'success';
        case 'CANCELED':
        case 'CANCELLED':
        case 'REFUNDED':
          return 'error';
        case 'PROCESSING':
        case 'SHIPPED':
          return 'warning';
        case 'PENDING':
          return 'info';
        default:
          return 'neutral';
      }
    }
    function getPaymentStatusColor(status?: string): 'success' | 'error' | 'warning' | 'info' | 'neutral' {
      if (!status) return 'neutral';

      switch (status.toUpperCase()) {
        case 'COMPLETED':
          return 'success';
        case 'FAILED':
        case 'CANCELED':
        case 'CANCELLED':
          return 'error';
        case 'PENDING':
        case 'PROCESSING':
          return 'warning';
        case 'REFUNDED':
        case 'PARTIALLY_REFUNDED':
          return 'info';
        default:
          return 'neutral';
      }
    }
    async function handleCancelOrder() {
      if (!order()?.canBeCanceled || isCanceling()) return;
      isCanceling.set(true);
      try {
        await cancelOrder(order()!.id);
        await refreshOrder();
        toast.add({
          title: t('cancel.success_title'),
          description: t('cancel.success_description'),
          color: 'success',
          icon: 'i-heroicons-check-circle',
        });
      } catch (error) {
        const status = (error as { status?: number })?.status;
        log.error({ action: 'order:cancel', status, error });
        const isConflict = status === 409 || status === 400;
        notify('webside-order:cancel', error, {
          title: t('cancel.error_title'),
          fallback: isConflict ? t('cancel.error_conflict') : t('cancel.error_description'),
        });
        // Sync to the authoritative state — maybe someone else already
        // canceled it or the status moved on since page load.
        if (isConflict) await refreshOrder();
      } finally {
        isCanceling.set(false);
      }
    }
    const { fetching: isFetchingInvoice, open: openOrderInvoice } = scope(() => useOrderInvoice());
    async function handleDownloadInvoice() {
      if (!order()?.id) return;
      const outcome = await openOrderInvoice(order()!.id);
      if (outcome.kind === 'missing') {
        toast.add({
          title: t('invoice.error_title'),
          description: t('invoice.error_missing'),
          color: 'error',
          icon: 'i-heroicons-x-circle',
        });
      } else if (outcome.kind === 'failed') {
        notify('webside-order:invoice', outcome.error, {
          title: t('invoice.error_title'),
          fallback: t('invoice.error_description'),
        });
      }
    }
    const { reorder, reordering } = scope(() =>
      useReorder({
        t,
        icons: { empty: 'i-heroicons-exclamation-triangle', success: 'i-heroicons-shopping-cart' },
      }),
    );
    const isReordering = computed(() => reordering() !== null);
    // Buying an order again needs a cart: a browse-only store has none.
    const cartEnabled = scope(() => useStoreFeature('cart'));
    async function handleReorder() {
      if (order()?.id) await reorder(order()!.id);
    }
    return {
      $i18n,
      t,
      locale,
      productReviewsEnabled,
      orderId,
      order,
      refreshOrder,
      stale,
      stillChecking,
      parcel,
      isCanceling,
      localePath,
      productUrl,
      isMobileOrTablet,
      paymentMethodLabel,
      orderTimeline,
      pricingItems,
      isOffPathTerminalStatus,
      orderSteps,
      orderProgressPercentage,
      currentStepValue,
      stepperColor,
      orderAlert,
      sectionsState,
      getStatusColor,
      getPaymentStatusColor,
      handleCancelOrder,
      isFetchingInvoice,
      handleDownloadInvoice,
      isReordering,
      cartEnabled,
      handleReorder,
    };
  });
}
