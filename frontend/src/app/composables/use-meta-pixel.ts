import { log } from '@core/log';
import { isClient } from '@core/platform';
import { effectScope, watch } from '@core/reactivity';
import { useScriptMetaPixel } from '@core/scripts';
import { META_EVENT_ID_HEADER } from '@shared/constants/analytics';
import type { MetaCommonData, MetaTrackOptions } from '@shared/types/meta-pixel';
import { useTenantStore } from '@app/stores/tenant';
import { $api } from '@app/utils/api';
import { toMetaPayload } from '@app/utils/pixel-payloads';
import { useStorageConsent } from './use-storage-consent';

/**
 * Typed wrapper around `useScriptMetaPixel`.
 *
 * Why wrap?
 * 1. **Consent gating.** The pixel must not fire until the customer
 *    granted ``ad_storage`` consent through the cookie banner.
 *    ``setupMetaPixelConsent`` in ``setups.ts`` flips the SDK's
 *    consent state when the toggle changes; this composable
 *    short-circuits when the pixel id is missing or consent isn't
 *    granted yet.
 * 2. **Server-side deduplication.** Every ``track*`` method accepts
 *    (and auto-mints) an ``eventID`` so the server-side Conversions
 *    API dispatcher can post the matching server event with the
 *    same id — Meta then dedups the pair and counts one event.
 * 3. **No-op posture in dev / SSR.** The script's proxy is already a no-op in
 * those contexts; we lean on it so call sites don't have to
 * guard for the server.
 *
 * Browser-only events (Search, AddPaymentInfo, BlogRead) live entirely in
 * this file — the server side does not also post them. Browser+server
 * events (ViewContent, AddToCart, InitiateCheckout, Purchase, Refund,
 * CompleteRegistration) need the same eventID on both legs:
 *
 * - InitiateCheckout/Purchase ids are minted at order creation and stored
 *   on the order, so the success page reads them back from
 *   ``order.metaEventIds``.
 * - For AddToCart the browser mints the id before the request that makes the
 *   event and sends it as ``X-Meta-Event-Id`` (the cart store with
 *   ``serverEventId``).
 * - For CompleteRegistration Django mints it and says it on the answer that
 *   signs the new customer in (``meta.signed_up_event_id``), where the auth
 *   plugin reads it. The browser keeps none: a reload between the form and the
 *   code would lose it, and Meta would count two.
 * - ViewContent has no request of its own to ride: ``trackViewContent``
 *   reports the server leg itself, once advertising is allowed.
 *
 * The server leg is sent only with a pixel and advertising consent.
 */

const NOOP_PROXY = new Proxy(() => undefined, {
  get: () => () => undefined,
  apply: () => undefined,
});

type FbqEventName =
  | 'PageView'
  | 'ViewContent'
  | 'AddToCart'
  | 'AddPaymentInfo'
  | 'InitiateCheckout'
  | 'Purchase'
  | 'Search'
  | 'CompleteRegistration'
  | 'Lead'
  | 'Subscribe';

/**
 * 32 hex characters, the form the server routes accept (`zMetaEventId`).
 * `getRandomValues` and not `randomUUID`, which a page served over plain
 * HTTP does not have.
 */
const newEventId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');

export function useMetaPixel() {
  const tenantStore = useTenantStore();
  // Tenant-only — no platform/env fallback (every tenant provisions its
  // own Pixel; a shared id would mix ad accounts across merchants).
  const pixelId = tenantStore.metaPixelId();

  const isProvisioned = !!pixelId;

  // The consent-gated registration happens once in `setupMetaPixelConsent`;
  // calls here share it and return the same proxy.
  //
  // `trigger: 'manual'` is load-bearing: each call of a script arms its own
  // trigger, and one without it gets the default `'onNuxtReady'`. The cart
  // store captures this composable while the plugins run, before `app.ts`, so
  // omitting it would load fbevents.js without consent. `'manual'` arms
  // nothing, so only the consent trigger from `setups.ts` starts the load;
  // events queue on the `window.fbq` stub until then.
  //
  // On the server this answers `NOOP_PROXY`: all tracking events are
  // browser-side (the Conversions API events are sent by the backend).
  const proxy =
    isProvisioned && isClient
      ? useScriptMetaPixel({
          id: pixelId,
          // bundle:false — never fetch the vendor script into the shared
          // image at build time; per-tenant analytics load from the vendor
          // at runtime.
          scriptOptions: { trigger: 'manual' },
        }).proxy
      : { fbq: NOOP_PROXY };

  /**
   * The id an event's server copy is to carry, or nothing when the server is
   * not to be told: without a pixel or advertising consent the request that
   * would carry it says nothing about the visitor.
   */
  const serverEventId = (): string | undefined =>
    isProvisioned && useStorageConsent('ad_storage')() ? newEventId() : undefined;

  /**
   * Runs `send` once advertising is allowed: now, or when the visitor allows
   * it later on this document, which is when the pixel sends the events it
   * has queued. Outlives the page that made the event, as the queue does.
   */
  function whenAdAllowed(send: () => Promise<void>) {
    const scope = effectScope(true);
    scope.run(() => {
      // Not `flush: 'sync'`: the server judges consent by the request's
      // cookies, and their writes are queued by the same change, before this.
      watch(
        useStorageConsent('ad_storage'),
        (granted) => {
          if (!granted) return;
          void send();
          scope.stop();
        },
        { immediate: true },
      );
    });
  }

  async function reportViewContent(productId: number, eventId: string) {
    try {
      await $api('/api/meta-capi/view-content', {
        method: 'POST',
        body: { productId },
        headers: { [META_EVENT_ID_HEADER]: eventId },
        // The visitor may already be leaving the page.
        keepalive: true,
      });
    } catch (error) {
      log.warn({ action: 'meta:viewContent', error });
    }
  }

  const fbq = (
    cmd: 'track' | 'trackCustom',
    name: FbqEventName | string,
    data?: MetaCommonData,
    options?: MetaTrackOptions,
  ): string | undefined => {
    if (!isProvisioned) return undefined;
    const eventID = options?.eventID || newEventId();
    proxy.fbq(cmd, name, toMetaPayload(data), { eventID });
    return eventID;
  };

  const trackViewContent = (data: MetaCommonData, productId: number) => {
    const eventID = fbq('track', 'ViewContent', data);
    if (eventID) whenAdAllowed(() => reportViewContent(productId, eventID));
    return eventID;
  };

  const trackAddToCart = (data: MetaCommonData, options?: MetaTrackOptions) => fbq('track', 'AddToCart', data, options);

  const trackInitiateCheckout = (data: MetaCommonData, options?: MetaTrackOptions) =>
    fbq('track', 'InitiateCheckout', data, options);

  const trackAddPaymentInfo = (data: MetaCommonData, options?: MetaTrackOptions) =>
    fbq('track', 'AddPaymentInfo', data, options);

  const trackPurchase = (data: MetaCommonData, options?: MetaTrackOptions) => fbq('track', 'Purchase', data, options);

  const trackSearch = (data: MetaCommonData, options?: MetaTrackOptions) => fbq('track', 'Search', data, options);

  const trackCompleteRegistration = (data?: MetaCommonData, options?: MetaTrackOptions) =>
    fbq('track', 'CompleteRegistration', data, options);

  const trackLead = (data?: MetaCommonData, options?: MetaTrackOptions) => fbq('track', 'Lead', data, options);

  /**
   * A shopper read a blog post (`useArticleRead` says when). Meta has no
   * standard event for that, so it is a custom one, sent with
   * `trackCustom`: its name is a string of at most 50 characters, and
   * parameter keys hold no spaces
   * (https://developers.facebook.com/docs/meta-pixel/implementation/conversion-tracking,
   * "Custom events" and "Parameters").
   */
  const trackBlogRead = (data: Pick<MetaCommonData, 'contentName' | 'contentCategory' | 'contentIds'>) =>
    fbq('trackCustom', 'BlogRead', data);

  return {
    isProvisioned,
    newEventId,
    serverEventId,
    trackViewContent,
    trackAddToCart,
    trackInitiateCheckout,
    trackAddPaymentInfo,
    trackPurchase,
    trackSearch,
    trackCompleteRegistration,
    trackLead,
    trackBlogRead,
  };
}
