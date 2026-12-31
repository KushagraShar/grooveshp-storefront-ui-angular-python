import { Component, computed, input, output } from '@angular/core';
import { UiPrimitive } from '@ui/core/primitive';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './progress-steps.i18n';

/**
 * The checkout's progress, as the boards draw it: four items over the
 * three pages — Details, Delivery, Payment and Review — each a bar that
 * fills once reached, numbered, and ticked once done. Review has no page
 * of its own: it shares the payment page and lights once a payment
 * method is chosen there (PLAN D10).
 *
 * A done step can be revisited and the next one asked for; the page
 * decides (`select` carries the PAGE index), so the per-step validation
 * still gates every forward move. The open step takes the focus after a
 * change (`useCheckoutPlace`), so it can, though it is no control.
 */
@Component({
  selector: 'app-checkout-progress-steps',
  imports: [UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './progress-steps.html',
})
export class CheckoutProgressSteps {
  /** The page on screen: 0 details, 1 delivery, 2 payment. */
  readonly current = input.required<number>();

  /** Whether a payment method is chosen — lights Review. */
  readonly paymentChosen = input.required<boolean>();

  readonly selected = output<number>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Checkout/ProgressSteps', MESSAGES);

  protected readonly items = computed(() => {
    const reviewReached = this.current() === 2 && this.paymentChosen();
    return [
      { key: 'details', page: 0, reached: true, done: this.current() > 0 },
      { key: 'delivery', page: 1, reached: this.current() >= 1, done: this.current() > 1 },
      { key: 'payment', page: 2, reached: this.current() >= 2, done: reviewReached },
      { key: 'review', page: 2, reached: reviewReached, done: false },
    ].map((item, index) => ({
      ...item,
      number: index + 1,
      // A done step, or the very next page, can be asked for; Review is the
      // payment page itself.
      selectable: item.key !== 'review' && item.page !== this.current() && item.page <= this.current() + 1,
      current: item.key !== 'review' && item.page === this.current(),
    }));
  });
}
