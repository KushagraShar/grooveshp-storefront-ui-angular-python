import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useIntersectionObserver } from '@core/browser';
import { isClient, isServer } from '@core/platform';
import { GA4_CLIENT_ID_PATTERN, GA4_GET_TIMEOUT_MS, GA4_SESSION_ID_PATTERN } from '@shared/constants/google-tracking';
import type { Ga4ContextRequest } from '@shared/openapi/types.gen';
import type {
  GA4CheckoutData,
  GA4CheckoutErrorData,
  GA4CommonData,
  GA4ItemListData,
  GA4LoginData,
  GA4NewsletterSubscribeData,
  GA4PaymentData,
  GA4PromotionData,
  GA4PurchaseData,
  GA4RefundData,
  GA4SearchData,
  GA4SelectItemData,
  GA4ShippingData,
  GA4SignUpData,
} from '@shared/types/ga4';
import { useCookieControl } from './use-cookie-control';
import { useGoogleTag } from './use-google-tag';
import { SEEN_SHARE } from './use-list-visibility';
import { useStorageConsent } from './use-storage-consent';

/**
 * Typed wrapper around `useScriptGoogleAnalytics`.
 *
 * Why wrap?
 * 1. **Consent gating.** ``setupGoogleAnalyticsConsent`` in
 *    ``setups.ts`` flips the SDK's per-storage consent state when
 *    the cookie banner toggle changes. A shared tag can load on ads
 *    consent alone, so auth, newsletter, list and promotion events also check analytics
 *    consent before queueing. Every event requires a measurement id.
 * 2. **Spec-correct event names.** GA4 silently drops unknown
 *    parameters, so we surface custom events alongside the Recommended Event
 *    catalogue (``view_item``, ``add_to_cart``, ``begin_checkout``,
 *    ``purchase`` …) with typed parameter shapes.
 * 3. **No-op posture in dev / SSR.** The script's proxy is already a no-op in
 * those contexts; we lean on it so call sites don't have to
 * guard for the server.
 *
 * Reference:
 * https://developers.google.com/analytics/devguides/collection/ga4/reference/events
 */

type GA4EventName =
  | 'page_view'
  | 'view_item'
  | 'view_item_list'
  | 'select_item'
  | 'view_promotion'
  | 'select_promotion'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'view_cart'
  | 'begin_checkout'
  | 'add_shipping_info'
  | 'add_payment_info'
  | 'purchase'
  | 'refund'
  | 'search'
  | 'sign_up'
  | 'login'
  | 'newsletter_subscribe'
  | 'generate_lead'
  | 'checkout_error';

type GA4Payload = Record<string, unknown>;

function gtagGetField(
  tag: (...args: unknown[]) => void,
  gaId: string,
  field: 'client_id' | 'session_id',
  timeoutMs: number,
): Promise<string | undefined> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (typeof value === 'string') resolve(value);
      else if (typeof value === 'number' && Number.isFinite(value)) resolve(String(value));
      else resolve(undefined);
    };
    const timer = setTimeout(() => finish(undefined), timeoutMs);
    try {
      tag('get', gaId, field, finish);
    } catch {
      finish(undefined);
    }
  });
}

export function useGA4() {
  // The tag is owned by useGoogleTag: one registration shape, tenant-only
  // ids, `trigger: 'manual'` so this consumer never re-arms an early
  // load, and the same denied-by-default consent block everywhere.
  const { gaId, gtag: tag } = useGoogleTag();
  const { cookiesEnabledIds } = useCookieControl();
  const analyticsConsent = useStorageConsent('analytics_storage');
  const isProvisioned = !!gaId;

  const gtag = (name: GA4EventName, params?: GA4Payload): void => {
    if (!isProvisioned) return;
    tag('event', name, params ?? {});
  };

  /**
   * Reads the active `gtag.js` client and session ids for server-side GA4
   * Measurement Protocol reporting at order submission.
   *
   * Returns `undefined` when analytics consent is not granted (before or
   * after the tag answers), the store has no GA4 measurement id, the tag is
   * blocked/unavailable within `GA4_GET_TIMEOUT_MS`, or `client_id` is
   * missing/malformed. Never reads `_ga` cookies and never invents a
   * `sessionId`.
   */
  const getClientContext = async (): Promise<Ga4ContextRequest | undefined> => {
    if (!isClient || !isProvisioned) return undefined;
    if (!analyticsConsent()) return undefined;

    const [rawClientId, rawSessionId] = await Promise.all([
      gtagGetField(tag, gaId, 'client_id', GA4_GET_TIMEOUT_MS),
      gtagGetField(tag, gaId, 'session_id', GA4_GET_TIMEOUT_MS),
    ]);

    // Consent as it stands once the tag answered: withdrawn meanwhile, the
    // order carries nothing of it.
    if (!analyticsConsent()) return undefined;
    const enabled = cookiesEnabledIds() ?? [];
    if (!rawClientId || !GA4_CLIENT_ID_PATTERN.test(rawClientId)) return undefined;

    const sessionId = rawSessionId && GA4_SESSION_ID_PATTERN.test(rawSessionId) ? rawSessionId : undefined;

    return {
      clientId: rawClientId,
      ...(sessionId ? { sessionId } : {}),
      adUserData: enabled.includes('ad_user_data'),
      adPersonalization: enabled.includes('ad_personalization'),
    };
  };

  const trackViewItem = (data: GA4CommonData) => gtag('view_item', data);

  // Ads consent alone can load the shared tag. These events must never
  // reach its queue until the shopper grants analytics consent.
  const canTrack = computed(() => isClient && isProvisioned && analyticsConsent());
  function trackWithConsent(name: GA4EventName, data: GA4Payload) {
    if (canTrack()) gtag(name, data);
  }

  const trackViewItemList = (data: GA4ItemListData) => trackWithConsent('view_item_list', data);

  const trackSelectItem = (data: GA4SelectItemData) => trackWithConsent('select_item', data);

  const trackViewPromotion = (data: GA4PromotionData) => trackWithConsent('view_promotion', data);

  const trackSelectPromotion = (data: GA4PromotionData) => trackWithConsent('select_promotion', data);

  const trackAddToCart = (data: GA4CommonData) => gtag('add_to_cart', data);

  const trackRemoveFromCart = (data: GA4CommonData) => gtag('remove_from_cart', data);

  const trackViewCart = (data: GA4CommonData) => gtag('view_cart', data);

  const trackBeginCheckout = (data: GA4CheckoutData) => gtag('begin_checkout', data);

  const trackAddShippingInfo = (data: GA4ShippingData) => gtag('add_shipping_info', data);

  const trackAddPaymentInfo = (data: GA4PaymentData) => gtag('add_payment_info', data);

  const trackPurchase = (data: GA4PurchaseData) => gtag('purchase', data);

  const trackRefund = (data: GA4RefundData) => gtag('refund', data);

  const trackSearch = (data: GA4SearchData) => gtag('search', data);

  const trackSignUp = (data?: GA4SignUpData) => trackWithConsent('sign_up', data ?? {});

  const trackLogin = (data?: GA4LoginData) => trackWithConsent('login', data ?? {});

  const trackNewsletterSubscribe = (data: GA4NewsletterSubscribeData) => trackWithConsent('newsletter_subscribe', data);

  /** A form of the store's own was sent. Nothing of it: neither what it asks nor what was answered. */
  const trackLead = () => trackWithConsent('generate_lead', {});

  const trackCheckoutError = (data: GA4CheckoutErrorData) => gtag('checkout_error', data);

  return {
    isProvisioned,
    canTrack,
    getClientContext,
    trackViewItem,
    trackViewItemList,
    trackSelectItem,
    trackViewPromotion,
    trackSelectPromotion,
    trackAddToCart,
    trackRemoveFromCart,
    trackViewCart,
    trackBeginCheckout,
    trackAddShippingInfo,
    trackAddPaymentInfo,
    trackPurchase,
    trackRefund,
    trackSearch,
    trackSignUp,
    trackLogin,
    trackNewsletterSubscribe,
    trackLead,
    trackCheckoutError,
  };
}

/** Start observing on consent, including content already on screen. Ignore stale deliveries. */
export function useGA4Visibility(
  canTrack: Signal<boolean>,
  targets: () => HTMLElement[],
  view: (element: Element) => void,
) {
  if (isServer) return;
  const active = computed(() => (canTrack() ? targets() : []));
  useIntersectionObserver(
    active,
    (entries) => {
      for (const entry of entries) {
        if (
          entry.isIntersecting &&
          entry.intersectionRatio >= SEEN_SHARE &&
          entry.target instanceof HTMLElement &&
          active().includes(entry.target)
        ) {
          view(entry.target);
        }
      }
    },
    { threshold: SEEN_SHARE },
  );
}
