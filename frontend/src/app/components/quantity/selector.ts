import { Component, computed, input, linkedSignal, signal, untracked } from '@angular/core';
import { useI18n } from '@core/i18n';
import { watch } from '@core/reactivity';
import { UiInputNumber } from '@ui/input-number/input-number';
import { useApiError } from '@app/composables/use-api-error';
import { useCartStore } from '@app/stores/cart';
import { isAborted } from '@app/utils/api-error';

/**
 * Cart quantity stepper, for every design.
 *
 * Each change is written at once, and the +/- buttons wait for it: while a
 * write is in flight they are disabled, so a burst of taps cannot run the
 * line ahead of the cart. The subtotal and the free-delivery meter
 * therefore move with every step. The field itself stays editable, so a
 * keyboard user keeps their focus: a value typed or stepped with the arrow
 * keys during a write is sent once that write lands, the newest one only.
 * A refused write goes back to the cart's own quantity and says why.
 *
 * `incrementDisabled` / `decrementDisabled` reach `ui-input-number`'s own
 * buttons, so a press held down stops repeating too; it still adds its own
 * limits ("+" off at the most that can be asked for, "-" off at one).
 *
 * A line that can have none is closed: no number of it passes the checkout, so all
 * there is to do is remove it.
 */
@Component({
  selector: 'app-quantity-selector',
  imports: [UiInputNumber],
  host: { 'data-host': '' },
  templateUrl: './selector.html',
})
export class QuantitySelector {
  /** The most units the line can have. */
  readonly max = input.required<number>();

  readonly cartItemId = input.required<number>();

  /** The field's name for a screen reader: whose quantity it is. */
  readonly label = input.required<string>();

  private readonly i18n = useI18n();
  private readonly apiError = useApiError();
  private readonly cartStore = useCartStore();

  private readonly serverQuantity = computed(() => {
    const item = this.cartStore.cart()?.items?.find((i) => i.id === this.cartItemId());
    return item?.quantity ?? 0;
  });

  protected readonly saving = signal(false);

  // Another tab, a sign-in merge or the server's own correction moves the
  // line: follow it, unless this stepper is mid-write.
  protected readonly quantity = linkedSignal<number, number>({
    source: this.serverQuantity,
    computation: (value, previous) => (previous && untracked(this.saving) ? previous.value : value),
  });

  // The newest value asked for while a write was in flight.
  private pending: number | null = null;

  constructor() {
    watch(this.quantity, (value) => this.save(value));
  }

  private async save(value: number) {
    if (this.saving()) {
      this.pending = value;
      return;
    }
    if (value === this.serverQuantity()) return;
    if (value < 1 || value > this.max()) {
      this.quantity.set(this.serverQuantity());
      return;
    }

    this.saving.set(true);
    try {
      await this.cartStore.updateCartItem(this.cartItemId(), { quantity: value });
    } catch (err) {
      // The line went with its cart: nothing is left to ask for it.
      if (isAborted(err)) this.pending = null;
      this.apiError.notify('cart:quantity', err, { title: this.i18n.t('error.default') });
    } finally {
      this.saving.set(false);
    }

    const next = this.pending;
    this.pending = null;
    if (next !== null && next !== this.serverQuantity()) {
      this.quantity.set(next);
      await this.save(next);
      return;
    }
    this.quantity.set(this.serverQuantity());
  }
}
