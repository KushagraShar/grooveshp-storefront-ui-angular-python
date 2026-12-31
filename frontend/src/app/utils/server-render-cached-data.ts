import { isServer } from '@core/platform';
import { payloadCachedData } from './payload-cached-data';

/**
 * One request per key per server render.
 *
 * `dedupe: 'defer'` joins only readers that arrive while a fetch is in
 * flight. A reader registered after it settled (a child component that is
 * made once its parent's data came) goes through `getCachedData`, and the
 * default ignores the payload outside hydration, so on the server it would
 * fetch the same key again (`core/async-data.ts`).
 *
 * The server app is one render, so the payload entry IS that render's
 * answer for the key; reusing it is always correct, and it is written only
 * on success. Server only: on the client a custom `getCachedData` also keeps
 * the entry from being cleared, and a remount after navigation must keep
 * refetching.
 *
 * Spread into the options of a `useFetch`/`useAsyncData` together with
 * `dedupe: 'defer'`; a caller's own `getCachedData` always wins.
 */
export function serverRenderCachedData(callerOptions: { getCachedData?: unknown } = {}) {
  return isServer && !callerOptions.getCachedData ? { getCachedData: payloadCachedData } : {};
}
