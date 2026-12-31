import { Component, computed, input, output, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { log } from '@core/log';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { UiFieldGroup } from '@ui/field-group/field-group';
import { UiIcon } from '@ui/icon/icon';
import { UiSeparator } from '@ui/separator/separator';
import { UiUser } from '@ui/user/user';
import type { Order } from '@shared/openapi/types.gen';
import { ShopTime } from '@app/components/shop-time';
import { useApiError } from '@app/composables/use-api-error';
import { useDevice } from '@app/composables/use-device';
import { useOrder } from '@app/composables/use-order';
import { usePaymentMethod } from '@app/composables/use-payment-method';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useText } from '@app/composables/use-text';
import { isOrderPaid } from '@app/utils/order-payment';
import { addressLine } from '@app/utils/street-number';
import { WebsideOrderCardItem } from './card-item';
import { MESSAGES } from './card.i18n';

@Component({
  selector: 'app-webside-order-card',
  imports: [
    ShopTime,
    UiBadge,
    UiButton,
    UiCard,
    UiFieldGroup,
    UiIcon,
    UiSeparator,
    UiSlot,
    UiUser,
    WebsideOrderCardItem,
  ],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class WebsideOrderCard {
  readonly order = input.required<Order>();
  readonly maxItems = input<number, number | undefined>(2, { transform: orDefault<number>(2) });

  readonly cancelled = output<number>();

  protected readonly isOrderPaid = isOrderPaid;
  protected readonly addressLine = addressLine;

  protected readonly i18n = useStoreI18n('components/variants/webside/Order/Card', MESSAGES);
  private readonly text = useText();
  protected readonly orderState = useOrder();
  protected readonly localePath = useLocalePath();
  protected readonly nuxtApp = useApp();
  private readonly device = useDevice();
  private readonly apiError = useApiError();
  protected readonly isCanceling = signal(false);

  protected readonly statusColor = computed(() => {
    switch (this.order().status) {
      case 'PENDING':
        return 'warning';
      case 'PROCESSING':
        return 'info';
      case 'SHIPPED':
        return 'primary';
      case 'DELIVERED':
      case 'COMPLETED':
        return 'success';
      case 'CANCELED':
      case 'REFUNDED':
        return 'error';
      default:
        return 'neutral';
    }
  });

  protected readonly paymentColor = computed(() => {
    switch (this.order().paymentStatus) {
      case 'COMPLETED':
        return 'success';
      case 'PENDING':
      case 'PROCESSING':
        return 'warning';
      case 'FAILED':
      case 'CANCELED':
        return 'error';
      case 'REFUNDED':
      case 'PARTIALLY_REFUNDED':
        return 'info';
      default:
        return 'neutral';
    }
  });

  protected readonly customerName = computed(() => {
    return `${this.order().firstName} ${this.order().lastName}`.trim();
  });

  protected readonly shortAddress = computed(() => {
    return this.text.contentShorten(addressLine(this.order()), 0, 35);
  });

  // `payWayKey`, not `paymentMethod`. The latter is the GATEWAY code the
    // payment handlers write (`acs_cod`, `viva_wallet`, `stripe`) and it is
    // empty until one of them runs. `payWayKey` is the shopper's own choice,
    // snapshotted on the order, and resolves through the same
    // `payment_methods.*` map the checkout uses.
  private readonly paymentMethod = usePaymentMethod();

  protected readonly paymentMethodDisplay = computed(() =>
    this.order().payWayKey ? this.paymentMethod.getPaymentMethodName(this.order().payWayKey) : '',
  );

  protected readonly actionButtonOrientation = computed(() => {
    if (this.device.isMobileOrTablet()) {
      return 'horizontal';
    }
    return this.order().canBeCanceled ? 'vertical' : 'horizontal';
  });

  protected readonly customerInitials = computed(() => {
    const names = this.customerName().split(' ');
    return names.map((name) => name.charAt(0).toUpperCase()).join('');
  });

  protected async handleCancel() {
    if (!this.order().canBeCanceled || this.isCanceling()) return;
    this.isCanceling.set(true);
    try {
      await this.orderState.cancelOrder(this.order().id);
      // No local success toast — the Django WebSocket notification
      // ("Η παραγγελία #X ακυρώθηκε") arrives within ~300ms and says the
      // same thing. Firing a second local toast just duplicates it, and
      // paid orders also get a "Refund processed" WS toast right after.
      // Parent refetches the list so the CANCELED status replaces the
      // cancel button, giving the user immediate visual confirmation.
      this.cancelled.emit(this.order().id);
    } catch (error) {
      const status = (error as { status?: number })?.status;
      log.error({ action: 'order:cancel:card', status, error });
      const isConflict = status === 409 || status === 400;
      this.apiError.notify('webside-order-card:cancel', error, {
        title: this.i18n.t('cancel_error_title'),
        fallback: isConflict ? this.i18n.t('cancel_error_conflict') : this.i18n.t('cancel_error_description'),
      });
      // Ask the parent to refetch so the stale ``canBeCanceled`` flag
      // updates (e.g. someone already canceled in another tab).
      if (isConflict) this.cancelled.emit(this.order().id);
    } finally {
      this.isCanceling.set(false);
    }
  }
}
