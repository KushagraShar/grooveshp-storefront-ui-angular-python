import { useApp } from '@core/app-context';
import type { App } from '@core/app-context';
import { createUseFetch } from '@core/async-data';
import { useRequestFetch } from '@core/http';
import type { $Fetch, FetchContext } from '@core/http';
import { apiRequestHooks } from '@app/utils/api';
import { serverRenderCachedData } from '@app/utils/server-render-cached-data';

type OnRequest = (context: FetchContext) => void | Promise<void>;

/**
 * The app fetchers' hooks (`apiRequestHooks`), then the caller's own
 * `onRequest` hooks. Every
 * fetcher here REPLACES a caller's `onRequest` with this list (override
 * mode, or an options spread), so the caller's are merged in rather
 * than silently dropped.
 */
function withApiHooks(nuxtApp: App, callerHooks: unknown) {
  return [...apiRequestHooks(nuxtApp), ...(callerHooks ? [callerHooks as OnRequest | OnRequest[]].flat() : [])];
}

/** The fetcher that answers a private page's preview from its samples while the server draws it (`app/plugins/api.ts`), in place of the visitor's own request; nothing on any other page. */
function sampleFetcher(nuxtApp: App): { $fetch?: $Fetch } {
  const { $privatePreviewFetch } = nuxtApp;
  return $privatePreviewFetch ? { $fetch: $privatePreviewFetch } : {};
}

/**
 * `useFetch` for the storefront's own `/api`, stating the page's locale (see
 * `apiRequestHooks` in app/utils/api.ts). On the server a key is fetched once
 * per render however many readers it has (`serverRenderCachedData`).
 *
 * The hook is added as an `onRequest` option rather than by handing `useFetch`
 * the `$api` instance: an explicit `$fetch` option takes the place of
 * `useRequestFetch()`, which is what forwards the visitor's cookies to our
 * `/api` while the server draws the page. The options are a function, so
 * `useApp()` runs at the call site.
 */
export const useApi = createUseFetch((callerOptions) => ({
  ...serverRenderCachedData(callerOptions),
  ...sampleFetcher(useApp()),
  onRequest: withApiHooks(useApp(), callerOptions.onRequest),
}));

/** {@link useApi} that lets the page be drawn before the answer is there. */
export const useLazyApi = createUseFetch((callerOptions) => ({
  ...serverRenderCachedData(callerOptions),
  lazy: true,
  ...sampleFetcher(useApp()),
  onRequest: withApiHooks(useApp(), callerOptions.onRequest),
}));

/**
 * `useRequestFetch()` for the storefront's own `/api`, stating the
 * page's locale.
 *
 * Kept for what `useRequestFetch` does and `$api` does not: during SSR
 * it forwards the visitor's request headers (host, cookies) to the local
 * route. Call it in setup scope, like `useRequestFetch`.
 */
export function useRequestApi(): $Fetch {
  const nuxtApp = useApp();
  const requestFetch = nuxtApp.$privatePreviewFetch ?? useRequestFetch();
  return ((...[request, options]: Parameters<$Fetch>) =>
    requestFetch(request, {
      ...options,
      onRequest: withApiHooks(nuxtApp, options?.onRequest),
    })) as $Fetch;
}
