import { isClient } from '@core/platform';
import { useScriptTikTokPixel } from '@core/scripts';
import type { TikTokCommonData } from '@shared/types/tiktok-pixel';
import { useTenantStore } from '@app/stores/tenant';
import { toTikTokPayload } from '@app/utils/pixel-payloads';

/**
 * Typed wrapper around `useScriptTikTokPixel`.
 *
 * Why wrap?
 * 1. **Consent gating.** The pixel must not fire until the customer
 *    granted ``ad_storage`` consent through the cookie banner.
 *    ``setupTikTokPixelConsent`` in ``setups.ts`` registers the script
 *    behind the consent trigger; this composable short-circuits when
 *    the pixel id is missing.
 * 2. **No-op posture in dev / SSR.** Same posture as `useMetaPixel`: the server
 * gets a noop proxy, so call sites don't have to guard for the server.
 *
 * All events are browser-only: there is no server-side Events API leg
 * (unlike Meta's Conversions API), so no ``event_id`` dedup is needed.
 *
 * Event names follow TikTok's catalogue — note the purchase event is
 * ``CompletePayment``, not ``Purchase`` (TikTok's ``Purchase`` is a
 * separate offline/shop event and doesn't power web conversion
 * optimisation).
 */

const NOOP_PROXY = new Proxy(() => undefined, {
  get: () => () => undefined,
  apply: () => undefined,
});

type TtqEventName =
  | 'ViewContent'
  | 'AddToCart'
  | 'InitiateCheckout'
  | 'AddPaymentInfo'
  | 'CompletePayment'
  | 'Search'
  | 'CompleteRegistration'
  | 'AddToWishlist'
  | 'PlaceAnOrder'
  | 'Contact'
  | 'Subscribe';

/** Minimal surface of the script's ``ttq`` proxy that we call. */
type TtqTracker = {
  track: (event: string, properties?: Record<string, unknown>) => void;
};

export function useTikTokPixel() {
  const tenantStore = useTenantStore();
  // Tenant-only — no platform/env fallback (every tenant provisions its
  // own Pixel; a shared id would mix ad accounts across merchants).
  const pixelId = tenantStore.tiktokPixelId();

  const isProvisioned = !!pixelId;

  // The consent-gated registration happens once in `setupTikTokPixelConsent`;
  // calls here share it and return the same proxy.
  //
  // `trigger: 'manual'` is load-bearing: each call of a script arms its own
  // trigger, and one without it gets the default `'onNuxtReady'`. The cart
  // store captures this composable while the plugins run, before `app.ts`, so
  // omitting it would load the script without consent. `'manual'` arms nothing,
  // so only the consent trigger from `setups.ts` starts the load; events queue
  // on the `window.ttq` stub until then.
  const proxy: { ttq: TtqTracker } =
    isProvisioned && isClient
      ? useScriptTikTokPixel({
          id: pixelId,
          // bundle:false — never fetch the vendor script into the shared
          // image at build time; per-tenant analytics load from the vendor
          // at runtime.
          scriptOptions: { trigger: 'manual' },
        }).proxy
      : { ttq: NOOP_PROXY as unknown as TtqTracker };

  const track = (name: TtqEventName, data?: TikTokCommonData): void => {
    if (!isProvisioned) return;
    proxy.ttq.track(name, toTikTokPayload(data));
  };

  const trackViewContent = (data: TikTokCommonData) => track('ViewContent', data);

  const trackAddToCart = (data: TikTokCommonData) => track('AddToCart', data);

  const trackInitiateCheckout = (data: TikTokCommonData) => track('InitiateCheckout', data);

  const trackAddPaymentInfo = (data: TikTokCommonData) => track('AddPaymentInfo', data);

  const trackCompletePayment = (data: TikTokCommonData) => track('CompletePayment', data);

  const trackSearch = (data: TikTokCommonData) => track('Search', data);

  const trackCompleteRegistration = (data?: TikTokCommonData) => track('CompleteRegistration', data);

  return {
    isProvisioned,
    trackViewContent,
    trackAddToCart,
    trackInitiateCheckout,
    trackAddPaymentInfo,
    trackCompletePayment,
    trackSearch,
    trackCompleteRegistration,
  };
}
