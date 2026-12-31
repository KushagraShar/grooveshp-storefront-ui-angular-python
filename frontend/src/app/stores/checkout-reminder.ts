import { computed, signal } from '@angular/core';
import * as z from 'zod';
import { log } from '@core/log';
import { defineStore } from '@core/store';
import { $api } from '@app/utils/api';
import { useCartStore } from './cart';

/** A request about the guest's tick that did not go through. */
export interface CheckoutReminderFailure {
  kind: 'save' | 'withdraw';
  error: unknown;
}

/** What the shopper last did with the box of one cart. */
interface Choice {
  cart: string;
  ticked: boolean;
  /** The tick waits for a valid address: nothing was sent for it yet. */
  waiting: boolean;
  /** The address the tick was given for, `null` while it waits or when this tab cannot tell. */
  address: string | null;
}

const zAddress = z.email().max(254);
const ENDPOINT = '/api/cart/checkout-reminder';

/**
 * A guest's consent to checkout reminders
 * (`components/checkout/reminder-opt-in.ts`),
 * held for as long as the app runs, so it stays while the shopper moves
 * between the steps and pages of one checkout. Until the shopper acts, the
 * box is drawn from the cart, which says whether the guest ticked it and did
 * not take it back (`checkoutReminderRequested`), never whether an email will
 * go out nor to which address.
 *
 * A consent belongs to the address it was given for. A tick is sent once, for
 * the address that stands then, or for the first valid one when the field
 * held none. Once the address changes the consent is withdrawn and the box
 * unticks: only a new tick gives one for the new address, so no tab ever
 * renews what another one took back.
 *
 * Every request runs in the background: nothing here holds up the order. The
 * actions never reject; they resolve with what failed, for the box to say.
 */
export const useCheckoutReminderStore = defineStore('checkoutReminder', () => {
  const cartStore = useCartStore();
  const choice = signal<Choice | null>(null);
  /** The box was unticked by a change of the address, which was `was` before. */
  const changed = signal<{ cart: string; was: string | null } | null>(null);

  const requested = (cart: string) => cartStore.cart()?.uuid === cart && cartStore.cart()!.checkoutReminderRequested;

  // A tick belongs to its cart: the cart of the next order starts unticked.
  const ticked = computed(() => {
    const cart = cartStore.cart()?.uuid;
    if (!cart) return false;
    return choice()?.cart === cart ? choice()!.ticked : requested(cart);
  });

  /** Whether to say that the new address needs a tick of its own. */
  const needsNewTick = computed(() => !ticked() && changed() !== null && changed()!.cart === cartStore.cart()?.uuid);

  // One request at a time, in the order the shopper acted: a DELETE must
  // never overtake the POST it takes back.
  let queue: Promise<unknown> = Promise.resolve();
  let waiting = 0;
  function inTurn<T>(task: () => Promise<T>): Promise<T> {
    waiting++;
    const result = queue.then(task).finally(() => {
      waiting--;
    });
    queue = result;
    return result;
  }

  /** Send the tick just given for `address`. */
  function give(cart: string, address: string): Promise<CheckoutReminderFailure | null> {
    const asked: Choice = { cart, ticked: true, waiting: false, address };
    choice.set(asked);
    return inTurn(async () => {
      // Taken back before its turn came: the DELETE is behind it.
      if (choice() !== asked) return null;
      try {
        await $api(ENDPOINT, { method: 'POST', body: { email: address, consent: true } });
        return null;
      } catch (error) {
        if (choice()! !== asked) return null;
        // It may still have reached Django: nothing may stay kept for a box
        // that shows unticked.
        const unticked: Choice = { cart, ticked: false, waiting: false, address: null };
        choice.set(unticked);
        try {
          await $api(ENDPOINT, { method: 'DELETE' });
        } catch (withdrawError) {
          if ((await cartStore.refreshCart()) === 'failed') {
            log.warn({ action: 'checkoutReminder:withdraw', error: withdrawError });
          } else if (requested(cart)) {
            // Both answers were lost, and Django took the tick.
            if (choice()! === unticked) choice.set(null);
            return null;
          }
        }
        return { kind: 'save', error };
      }
    });
  }

  /** Untick the box and take back whatever Django holds for the cart, given in this tab or not. */
  function takeBack(cart: string): Promise<CheckoutReminderFailure | null> {
    const asked: Choice = { cart, ticked: false, waiting: false, address: null };
    choice.set(asked);
    return inTurn(async () => {
      try {
        await $api(ENDPOINT, { method: 'DELETE' });
        return null;
      } catch (error) {
        // It may have reached Django with its answer lost: the box follows the
        // cart, and stays ticked while that cannot be read either.
        const read = await cartStore.refreshCart();
        if (choice() !== asked) return null;
        choice.set(read !== 'failed' ? null : { cart, ticked: true, waiting: false, address: null });
        return ticked() ? { kind: 'withdraw', error } : null;
      }
    });
  }

  /**
   * The address the shopper committed (the field's `change`, never a
   * keystroke): the one a tick waited for, or a change that takes the consent
   * back. The address of a tick this tab did not send is not known here, so
   * any address set then is a change.
   */
  async function commit(email: string): Promise<CheckoutReminderFailure | null> {
    const cart = cartStore.cart()?.uuid;
    if (!cart) return null;
    if (!ticked()) {
      // Back to the address it was: there is no new one to tick for.
      if (changed()?.was === email) changed.set(null);
      return null;
    }
    const given = choice()?.cart === cart ? choice()! : null;
    if (given?.waiting) return zAddress.safeParse(email).success ? give(cart, email) : null;
    if (given?.address === email) return null;
    changed.set({ cart, was: given?.address ?? null });
    return takeBack(cart);
  }

  /** The shopper ticked or unticked the box, with `email` in the field. */
  async function setTicked(value: boolean, email: string): Promise<CheckoutReminderFailure | null> {
    const cart = cartStore.cart()?.uuid;
    if (!cart) return null;
    changed.set(null);
    if (!value) return takeBack(cart);
    if (zAddress.safeParse(email).success) return give(cart, email);
    choice.set({ cart, ticked: true, waiting: true, address: null });
    return null;
  }

  /**
   * The order exists and its cart is gone, the reminder with it: the next one
   * asks anew. Said of the ordered cart, whose copy here may still say the
   * box was ticked.
   */
  function reset() {
    const cart = cartStore.cart()?.uuid;
    choice.set(cart ? { cart, ticked: false, waiting: false, address: null } : null);
    changed.set(null);
  }

  /**
   * The order exists and its cart stays until it is paid. A request on its
   * way may still reach that cart, so the choice goes only after it, and the
   * box then shows what the cart says. The cart is read again after such a
   * request: the shopper may be back on the form, with a cart read before it.
   */
  function resetOnceSettled(): Promise<void> {
    const ordered = choice();
    const onItsWay = waiting > 0;
    return inTurn(async () => {
      if (onItsWay) await cartStore.refreshCart();
      if (choice() !== ordered) return;
      choice.set(null);
      changed.set(null);
    });
  }

  return { ticked, needsNewTick, setTicked, commit, reset, resetOnceSettled };
});
