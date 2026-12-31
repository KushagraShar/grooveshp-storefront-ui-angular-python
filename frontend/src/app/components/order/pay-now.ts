import { booleanAttribute, Component, computed, input, output, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { onDestroy, onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { TranslatedText } from '@core/translated-text';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { OrderDetail } from '@shared/openapi/types.gen';
import { ApiErrorAlert } from '@app/components/api-error-alert';
import { ShopTime } from '@app/components/shop-time';
import { useOrderCheckoutSession } from '@app/composables/use-order-checkout-session';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { describeApiError } from '@app/utils/api-error';
import type { DescribedApiError } from '@app/utils/api-error';
import { offersPaymentLink, orderPageLocation, PAYMENT_LINK_CLOSED_CODES } from '@app/utils/order-payment';
import { MESSAGES } from './pay-now.i18n';

/**
 * «Pay now» for an order that waits for its online payment: what is due,
 * until when it can be paid (`paymentHoldExpiresAt`), and a button that asks
 * Django for a new payment link for the same order and sends the browser to
 * the provider (`useOrderCheckoutSession`). A canceled payment returns to
 * the order's page.
 *
 * It draws nothing for an order Django offers no link for
 * (`offersPaymentLink`). When the deadline passes on the open page, or Django
 * refuses the link as closed (`PAYMENT_LINK_CLOSED_CODES`), it says so in
 * place of the button and emits `closed`, so the page can read the order
 * again; any other failure keeps the button, to try again.
 *
 * One component for every design: the account's order page and the order
 * confirmation, and, as a `reminder` naming the order and linking to it, the
 * cart and the checkout (`OrderAwaitingPaymentReminder`).
 */
@Component({
  selector: 'app-order-pay-now',
  imports: [ApiErrorAlert, ShopTime, TranslatedText, UiAlert, UiButton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './pay-now.html',
})
export class OrderPayNow {
  readonly order = input.required<OrderDetail>();

  /** The cart's and the checkout's reminder of an order placed earlier. */
  readonly reminder = input(false, { transform: booleanAttribute });

  readonly closed = output<void>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Order/PayNow', MESSAGES);
  private readonly localePath = useLocalePath();
  private readonly userSession = useUserSession();
  private readonly orderCheckoutSession = useOrderCheckoutSession();
  protected readonly opening = signal(false);
  protected readonly failure = signal<DescribedApiError | null>(null);

  /** Django's refusal that ended the offer. */
  protected readonly refusal = signal<DescribedApiError | null>(null);

  private readonly expired = signal(false);
  protected readonly orderPage = computed(() =>
    this.localePath(orderPageLocation(this.order(), this.userSession.user()?.id)),
  );

  protected readonly offer = computed<'closed' | 'expired' | 'open' | null>(() => {
    if (this.refusal()) return 'closed';
    if (!offersPaymentLink(this.order())) return null;
    return this.expired() ? 'expired' : 'open';
  });

  // The deadline is read against the browser's clock after mounting, so the
  // server's clock never decides what the page hydrates with; it may pass
  // while the page is open.
  private deadlineTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    onMounted(() => {
      watch(() => this.order().paymentHoldExpiresAt, (deadline) => this.followDeadline(deadline), { immediate: true });
    });
    onDestroy(() => {
      clearTimeout(this.deadlineTimer);
    });
  }

  private followDeadline(deadline: string | null) {
    clearTimeout(this.deadlineTimer);
    const left = deadline ? Date.parse(deadline) - Date.now() : Number.POSITIVE_INFINITY;
    this.expired.set(left <= 0);
    if (left > 0 && Number.isFinite(left)) {
      this.deadlineTimer = setTimeout(() => {
        this.expired.set(true);
        this.closed.emit();
      }, left);
    }
  }

  protected async pay() {
    if (this.opening()) return;
    this.opening.set(true);
    this.failure.set(null);
    try {
      window.location.href = await this.orderCheckoutSession.open(this.order(), this.orderPage());
    } catch (error) {
      const described = describeApiError(error, {
        title: this.i18n.t('error_title'),
        fallback: this.i18n.t('error_fallback'),
        opensPayment: true,
      });
      log.error({ action: 'order:payNow', code: described.code, error });
      if (described.code && PAYMENT_LINK_CLOSED_CODES.includes(described.code)) {
        this.refusal.set(described);
        this.closed.emit();
      } else {
        this.failure.set(described);
      }
      this.opening.set(false);
    }
  }
}
