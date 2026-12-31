import { computed, linkedSignal, untracked } from '@angular/core';
import type { Signal } from '@angular/core';

/** A value its component changes and its caller may hold. */
export interface Controlled<T> extends Signal<T> {
  set(value: T): void;
}

/**
 * The value behind a two-way binding (`[(open)]`) that belongs to whoever gives it.
 *
 * A caller that gives a value from the start holds it: `set` only asks, by `changed`, and the caller answers with a new
 * value or keeps the old one. When none was given, the component holds it itself, from `fallback` on, and still tells.
 */
export function controlled<T>(
  given: Signal<T | undefined>,
  changed: { emit(value: T): void },
  fallback: () => T,
): Controlled<T> {
  // Asked once, at the first use, when the inputs have their first values.
  const isHeldHere = computed(() => untracked(given) === undefined);
  const value = linkedSignal<T>(() => {
    const now = given();
    return now === undefined ? untracked(fallback) : now;
  });
  const set = (next: T) => {
    if (Object.is(untracked(value), next)) return;
    if (isHeldHere()) value.set(next);
    changed.emit(next);
  };
  return Object.assign(computed(() => value()), { set });
}
