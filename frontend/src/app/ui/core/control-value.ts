import { computed, effect, linkedSignal, untracked } from '@angular/core';
import type { Signal } from '@angular/core';
import type { Controlled } from './overlay/controlled';

/**
 * The value of a form control. It belongs to whoever gives it, as with `controlled`, but what is set counts at once:
 * keys and pastes can come faster than Angular draws, and each has to go on from the one before, not from what the caller
 * gave last. A caller that is drawn again with its old value has refused the new one, and gets its own back.
 */
export function controlValue<T>(given: Signal<T | undefined>, changed: { emit(value: T): void }, fallback: () => T): Controlled<T> {
  // Asked once, at the first use, when the inputs have their first values.
  const isHeldHere = computed(() => untracked(given) === undefined);
  const callers = computed<T>(() => {
    const now = given();
    return now === undefined ? untracked(fallback) : now;
  });
  const value = linkedSignal<T>(() => callers());

  // Runs after the caller was drawn and before the control is, so a refused value is never seen.
  effect(() => {
    if (!isHeldHere() && !Object.is(value(), callers())) value.set(callers());
  });

  const set = (next: T) => {
    if (Object.is(untracked(value), next)) return;
    value.set(next);
    changed.emit(next);
  };
  return Object.assign(computed(() => value()), { set });
}
