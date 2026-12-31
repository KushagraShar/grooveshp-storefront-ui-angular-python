import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { useApp } from '../app-context';
import { injectApp } from '../injector';
import { onDestroy } from '../lifecycle';
import { isServer } from '../platform';
import { useRequestEvent } from '../request';
import { isExternalUrl } from './route-location';
import type { RouteLocationRaw } from './route-location';
import { AppRouter } from './router';
import type { Guard, GuardAnswer } from './router';

export type { Guard, GuardAnswer, NavigationFailure } from './router';
export { isNavigationFailure } from './router';

/** A check before a page is opened (`middleware/`). */
export const defineGuard = (guard: Guard): Guard => guard;

/** Keeps the visitor where they are. For a guard to return. */
export const abortNavigation = (): false => false;

export interface NavigateToOptions {
  replace?: boolean;
  /** Leave the application: another site, or a page of this one opened as a document. */
  external?: boolean;
  /** The status the server redirects with. */
  redirectCode?: number;
  open?: { target?: string; windowFeatures?: Record<string, string | number | boolean> };
}

/** Opens a page. The server answers with a redirect; a guard returns what this returns, so that the visitor goes there. */
export function navigateTo(to: RouteLocationRaw | null | undefined, options: NavigateToOptions = {}): Promise<GuardAnswer> | GuardAnswer {
  const router = injectApp(AppRouter);
  const url = router.href(to ?? '/');
  if (options.open) {
    if (!isServer) window.open(url, options.open.target ?? '_blank', Object.entries(options.open.windowFeatures ?? {}).map(([key, value]) => `${key}=${value}`).join(','));
    return;
  }
  const external = options.external || isExternalUrl(url);
  if (isServer) {
    const event = useRequestEvent();
    if (event) event.share.redirect = { url, status: options.redirectCode ?? 302 };
    return router.guarding ? false : undefined;
  }
  if (external) {
    if (options.replace) window.location.replace(url);
    else window.location.href = url;
    // The page is on its way out: nothing of this one goes on.
    return router.guarding ? new Promise(() => {}) : undefined;
  }
  if (router.guarding) return { redirect: url, replace: options.replace };
  return router.push(url, { replace: options.replace }).then(() => undefined);
}

/** Gives the page being opened another layout than its own. For a guard on the server. */
export function setPageLayout(layout: string): void {
  injectApp(AppRouter).currentHeading().meta.layout = layout;
}

// ---- progress ----------------------------------------------------------------------------------------------------------------

export interface LoadingIndicator {
  progress: Signal<number>;
  isLoading: Signal<boolean>;
  error: Signal<boolean>;
  start: () => void;
  finish: (options?: { force?: boolean; error?: boolean }) => void;
  clear: () => void;
}

/** How far the opening of a page is, estimated: it nears the end for `duration` ms, and shows after `throttle` ms. */
export function useLoadingIndicator(options: { duration?: number; throttle?: number; hideDelay?: number; resetDelay?: number } = {}): LoadingIndicator {
  const { duration = 2000, throttle = 200, hideDelay = 500, resetDelay = 400 } = options;
  const progress = signal(0);
  const isLoading = signal(false);
  const error = signal(false);
  let running = false;
  let timers: ReturnType<typeof setTimeout>[] = [];
  let frame: number | undefined;
  const clear = () => {
    timers.forEach(clearTimeout);
    timers = [];
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  };
  const start = () => {
    clear();
    error.set(false);
    progress.set(0);
    running = true;
    const began = performance.now();
    const step = () => {
      progress.set((2 / Math.PI) * 100 * Math.atan(((performance.now() - began) / duration) * 100 / 50));
      frame = requestAnimationFrame(step);
    };
    timers.push(setTimeout(() => {
      isLoading.set(true);
      step();
    }, throttle));
  };
  const finish: LoadingIndicator['finish'] = (how = {}) => {
    if (!running && !how.force) return;
    running = false;
    clear();
    progress.set(100);
    if (how.error) error.set(true);
    timers.push(setTimeout(() => {
      isLoading.set(false);
      timers.push(setTimeout(() => progress.set(0), resetDelay));
    }, hideDelay));
  };
  if (!isServer) {
    const app = useApp();
    const stops = [app.hook('page:loading:start', start), app.hook('page:loading:end', () => finish())];
    onDestroy(() => {
      stops.forEach(stop => stop());
      clear();
    });
  }
  return { progress: progress.asReadonly(), isLoading: computed(() => isLoading()), error: error.asReadonly(), start, finish, clear };
}
