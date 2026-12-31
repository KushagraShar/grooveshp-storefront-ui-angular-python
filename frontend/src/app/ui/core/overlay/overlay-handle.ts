import { InjectionToken, inject } from '@angular/core';
import type { Controlled } from './controlled';

/** The hold `useOverlay()` has of a component it drew: the overlay inside that component opens and closes by it. */
export interface OverlayHandle {
  isOpen: Controlled<boolean>;
  /** The overlay has left the page. */
  left: () => void;
  /** Set by the overlay that took the handle; another one inside it is on its own. */
  isTaken: boolean;
}

export const OVERLAY_HANDLE = new InjectionToken<OverlayHandle>('OVERLAY_HANDLE');

/** The handle of the component around this overlay, when `useOverlay()` drew it and this is its outermost overlay. */
export function claimOverlay(): OverlayHandle | undefined {
  const handle = inject(OVERLAY_HANDLE, { optional: true });
  if (!handle || handle.isTaken) return undefined;
  handle.isTaken = true;
  return handle;
}
