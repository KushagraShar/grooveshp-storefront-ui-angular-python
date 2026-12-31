import { signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { onAppReady } from '@core/app-context';
import { asReadonly } from '@core/reactivity';

/**
 * Mount an overlay's content once the page is idle, hidden, and keep it
 * mounted: bind `[unmountOnHide]="!premount()"` on a `ui-slideover` /
 * `ui-modal`.
 * Opening it is then a matter of showing it.
 *
 * An overlay mounts its content when it opens, by default, inside the tap
 * that opens it. For the phone menu that is most of the tap, and on a phone the
 * menu is a control every visitor taps. `onAppReady` runs the mount in an idle
 * callback after hydration, when the visitor is reading.
 *
 * Content that must not run before the overlay is open (a request it
 * makes on mount) keeps its own `@if` on the open state.
 */
export function useOverlayPremount(): Signal<boolean> {
  const premount = signal(false);
  onAppReady(() => {
    premount.set(true);
  });
  return asReadonly(premount);
}
