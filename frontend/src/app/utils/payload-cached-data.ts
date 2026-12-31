import type { AsyncDataOptions } from '@core/async-data';

/**
 * `getCachedData` for a fetch of a component that can start after the page
 * was taken over: a section of the page builder, a phone menu.
 *
 * The default answers with what the server found only while the browser
 * takes the page over (`isHydrating`). A component that starts later would
 * begin with nothing, and draw an empty band where the server drew a full
 * one, or ask for what the server already answered. The answer is right
 * there in the page both times.
 *
 * So on the initial read, prefer it whatever the moment, and keep the
 * default's other rules.
 *
 * Generic over the fetch's data type, so the same function satisfies
 * every call site's `getCachedData` signature; every reader of one key
 * must pass it.
 */
export function payloadCachedData<T>(
  ...[key, nuxtApp, ctx]: Parameters<NonNullable<AsyncDataOptions<T>['getCachedData']>>
): T | undefined {
  if (nuxtApp.isHydrating || ctx.cause === 'initial') {
    const fromPayload = nuxtApp.payload.data[key];
    if (fromPayload !== undefined) return fromPayload as T;
  }
  if (ctx.cause !== 'refresh:manual' && ctx.cause !== 'refresh:hook') {
    return nuxtApp.static.data[key] as T | undefined;
  }
  return undefined;
}
