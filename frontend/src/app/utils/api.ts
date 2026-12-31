import { useApp } from '@core/app-context';
import type { App } from '@core/app-context';
import type { $Fetch, FetchContext } from '@core/http';
import { isClient } from '@core/platform';
import { SESSION_REPLACED } from '@shared/constants/index';
import { markDegradedRender } from '@shared/utils/degraded-render';
import { isReadCall } from './api-error';

/**
 * The `onRequest` hook that states the PAGE's locale on a request to the
 * storefront's own `/api`.
 *
 * An `/api` call does not carry the page path, from the browser or from the
 * server while it renders. So the page locale has to travel as a header,
 * and `backend/app/middleware/locale.py` reads it back.
 *
 * `$i18n.locale` is the locale of the page being rendered (from its path
 * prefix under `prefix_except_default`), on the server during SSR and in
 * the browser afterwards. It is read when the
 * request is made, not when the hook is created, so a client-side
 * language switch applies to the very next call.
 *
 * A call that names its own language keeps it: the checkout's order is
 * placed in the language its legal texts were read in, whatever the page
 * switched to while it was being placed (`useCheckoutSubmit`).
 */
export function pageLocaleHeader(nuxtApp: App) {
  return ({ request, options }: FetchContext): void => {
    if (typeof request === 'string' && request.startsWith('/api/') && !options.headers.has('X-Language')) {
      options.headers.set('X-Language', nuxtApp.$i18n.locale());
    }
  };
}

/**
 * The `onRequest` hook that keeps the browser's HTTP cache out of a call
 * to the storefront's own `/api`: every answer is this visitor's, now.
 *
 * The server says so too (`private, no-store`, `backend/app/core/edge_cache.py`),
 * but a browser that already stored an answer never asks again. HTTP lets
 * it keep a 404 or a 410 that carried no `Cache-Control`, and on
 * 2026-10-27 an iPhone replayed the 410 of a session that had expired two
 * days earlier after every sign-in, so each one ended in "session
 * expired". `no-store` neither reads nor writes the cache. Browser only:
 * a server-side render has no HTTP cache.
 */
export function bypassBrowserCache({ request, options }: FetchContext): void {
  if (isClient && typeof request === 'string' && request.startsWith('/api/')) {
    options.cache = 'no-store';
  }
}

const GATEWAY_TIMEOUT = 504;

/**
 * How often a read is asked again while the server cannot judge its session: every
 * second of a change under way, which takes Django a few at most, and once it can
 * say whether the sign-in has ended, ten seconds after the change.
 */
const SESSION_REPLACED_REPEATS = 5;

/**
 * The `onRequest` hook for a call to the storefront's own `/api` that fails
 * with a 5xx, or because the session it was sent with was replaced.
 *
 * - While the server renders, the page goes on without what it asked for, so
 *   no cache may keep it (`markDegradedRender`), whichever read it was.
 * - A 504 says Django let the time run out (`backend/app/core/django_limits.py`):
 *   ofetch would ask the same again, and the visitor would wait twice.
 * - `SESSION_REPLACED`: the browser asks a read (`isReadCall`) again when the
 *   answer's `Retry-After` says, with the session it has by then; a change is
 *   never sent twice. The server that renders a page has the old session to the
 *   end, so it asks no more.
 */
export function onFailedCall(nuxtApp: App) {
  const event = nuxtApp.ssrContext?.event;
  return ({ request, options }: FetchContext): void => {
    if (typeof request !== 'string' || !request.startsWith('/api/')) return;
    options.onResponseError = [
      ({ response, options }) => {
        if (response.status === GATEWAY_TIMEOUT || (event && response.status === SESSION_REPLACED))
          options.retry = false;
        else if (response.status === SESSION_REPLACED) {
          options.retryDelay = Number(response.headers.get('Retry-After')) * 1_000;
          // ofetch counts the tries down here, so the second finds a number.
          if (isReadCall(request, options.method)) options.retry ??= SESSION_REPLACED_REPEATS;
        }
        if (event && response.status >= 500) markDegradedRender(event);
      },
      ...[options.onResponseError ?? []].flat(),
    ];
  };
}

/**
 * The `onRequest` hooks every app fetcher runs: `$api`
 * (app/plugins/api.ts) and `useApi` / `useLazyApi` / `useRequestApi`
 * (app/composables/use-api.ts).
 */
export function apiRequestHooks(nuxtApp: App) {
  return [pageLocaleHeader(nuxtApp), bypassBrowserCache, onFailedCall(nuxtApp)];
}

/**
 * The app's fetcher for the storefront's own `/api`, used wherever the
 * app would otherwise call `$fetch`. `$fetch` itself is not configured
 * globally, so the instance lives on the app (`app/plugins/api.ts`) and
 * this resolves it at call time.
 *
 * A function rather than `useApp().$api` at every call site, so a call
 * site reads like one of `$fetch`.
 */
export const $api = ((...args: Parameters<$Fetch>) => useApp().$api(...args)) as $Fetch;
