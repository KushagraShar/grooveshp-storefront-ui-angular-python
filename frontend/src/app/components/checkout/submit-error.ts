import { Component, computed, input, output, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { OrderDetail } from '@shared/openapi/types.gen';
import { ApiErrorAlert } from '@app/components/api-error-alert';
import { readUnpaidOrder } from '@app/composables/use-awaiting-payment-order';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CheckoutFailure } from '@app/utils/checkout-order';
import { formatCountdown } from '@app/utils/countdown';
import { orderPageLocation } from '@app/utils/order-payment';
import { MESSAGES } from './submit-error.i18n';

/**
 * Why the order was not placed, on the checkout page of every design. A
 * refusal for an earlier order of the cart that may already be paid
 * (`payment_in_progress`) also offers the retry once the time Django gave has
 * passed, and links the earlier order when there is one to open. Django's
 * answer names none, so the link is to the order this browser placed, only
 * once Django confirms that it still waits to be paid (`readUnpaidOrder`, the
 * check of the reminder above it).
 *
 * The retry button counts that time down, below the alert and not in it: an
 * alert is read out whole whenever its text changes. It is `aria-disabled`,
 * not `disabled`, so a screen reader can reach it and hear when it opens, and
 * a polite live region says the wait once and its end once, never every tick.
 */
@Component({
  selector: 'app-checkout-submit-error',
  imports: [ApiErrorAlert, UiAttrs, UiButton],
  host: { 'data-host': '' },
  templateUrl: './submit-error.html',
})
export class CheckoutSubmitError {
  readonly error = input.required<CheckoutFailure | null>();

  /** Seconds until the order can be sent again. */
  readonly retryWait = input.required<number>();

  /** The order can be placed from here: the payment step, with a total to accept. */
  readonly canRetry = input.required<boolean>();

  readonly retry = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly formatCountdown = formatCountdown;
  protected readonly orderPageLocation = orderPageLocation;

  protected readonly vm = setup(() => {
    const { t, locale } = useStoreI18n('components/Checkout/SubmitError', MESSAGES);
    const localePath = useLocalePath();
    const { user } = useUserSession();
    const locked = computed(() => this.retryWait() > 0 || !this.canRetry());
    const announcement = computed(() => {
      const refusal = this.error()?.paymentInProgress;
      if (!refusal) return '';
      if (this.retryWait() > 0) return t('opens_in', { seconds: refusal.retryAfterSeconds });
      return this.canRetry() ? t('open') : '';
    });
    const earlierOrder = signal<OrderDetail | null>(null);
    watch(
      () => this.error()?.paymentInProgress,
      async (refusal) => {
        earlierOrder.set(null);
        if (!refusal) return;
        const found = await readUnpaidOrder(locale());
        // An answer for a refusal the shopper has moved on from says nothing now.
        if (this.error()?.paymentInProgress === refusal) earlierOrder.set(found);
      },
      { immediate: true },
    );
    const onRetry = () => {
      if (!locked()) this.retry.emit();
    };
    return { t, localePath, user, locked, announcement, earlierOrder, onRetry };
  });
}
