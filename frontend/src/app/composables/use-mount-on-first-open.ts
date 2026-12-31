import { signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { asReadonly, watch } from '@core/reactivity';

/**
 * Whether an overlay has been opened at least once: bind it as the `@if` around
 * a deferred or lazy overlay, so its code (the dialog, the drawer runtime) is
 * fetched on the first open instead of on every page, and the overlay stays
 *
 * Unlike `useOverlayPremount`, which mounts an overlay the visitor is
 * sure to tap at idle, this is for the ones most visitors never open (the
 * shopping assistant): nothing loads until they do.
 */
export function useMountOnFirstOpen(open: Signal<boolean>): Signal<boolean> {
  const mounted = signal(open());
  watch(open, (isOpen) => {
    if (isOpen) mounted.set(true);
  });
  return asReadonly(mounted);
}
