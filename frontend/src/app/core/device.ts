import { ApplicationRef, Injectable, computed, inject, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { SSR_WIDTH_BY_DEVICE_CLASS } from '@shared/utils/device-class';
import type { DeviceClass } from '@shared/utils/device-class';
import { injectApp, isInInjectionContext } from './injector';
import { onMounted } from './lifecycle';
import { isServer } from './platform';
import { GIVEN_CONTEXT, STOREFRONT_CONTEXT } from './storefront-context';

const MOBILE = 639;
const TABLET = 1023;

/** How wide the page is: on the server, a width that stands for the visitor's kind of device. */
@Injectable({ providedIn: 'root' })
export class Viewport {
  /** The width the server drew for. None when the browser draws the page from nothing. */
  readonly ssrWidth = isServer || !inject(GIVEN_CONTEXT)
    ? SSR_WIDTH_BY_DEVICE_CLASS[inject(STOREFRONT_CONTEXT).deviceClass as DeviceClass]
    : undefined;
  readonly upToMobile = this.upTo(MOBILE);
  readonly upToTablet = this.upTo(TABLET);

  /** Whether the server's HTML has been taken over, so that drawing for another width can no longer disagree with it. */
  readonly settled = signal(this.ssrWidth === undefined);

  constructor() {
    if (!this.settled() && !isServer) void inject(ApplicationRef).whenStable().then(() => this.settled.set(true));
  }

  private upTo(width: number): Signal<boolean> {
    if (isServer) return signal(this.ssrWidth! <= width);
    const query = window.matchMedia(`(max-width: ${width}px)`);
    const matches = signal(query.matches);
    query.addEventListener('change', event => matches.set(event.matches), { passive: true });
    return matches;
  }
}

export interface DeviceKind {
  isMobile: Signal<boolean>;
  isMobileOrTablet: Signal<boolean>;
  isDesktop: Signal<boolean>;
}

/**
 * The kind of device the page is drawn for.
 *
 * A component whose HTML came from the server first answers as the server did, whatever the window says, and measures once it
 * is in the page: two answers would lay its elements over HTML drawn for another device. That goes for each component on its
 * own, since some take over their HTML long after the page has.
 */
export function useDevice(): DeviceKind {
  const { ssrWidth, settled, upToMobile, upToTablet } = injectApp(Viewport);
  const drawn = signal(ssrWidth === undefined || !isInInjectionContext());
  if (!drawn()) onMounted(() => drawn.set(true));

  const upTo = (width: number, measured: Signal<boolean>) =>
    computed(() => (ssrWidth !== undefined && !(settled() && drawn()) ? ssrWidth <= width : measured()));
  const isMobileOrTablet = upTo(TABLET, upToTablet);
  return { isMobile: upTo(MOBILE, upToMobile), isMobileOrTablet, isDesktop: computed(() => !isMobileOrTablet()) };
}
