import { computed, signal } from '@angular/core';
import { useApp, useState } from '@core/app-context';
import { until, useEventListener } from '@core/browser';
import { useColorMode } from '@core/color-mode';
import { useHead, useSeoMeta } from '@core/head';
import type { ResolvableHead } from '@core/head';
import { useLocaleHead } from '@core/i18n';
import { nextRender, onMounted } from '@core/lifecycle';
import { isServer } from '@core/platform';
import { watch } from '@core/reactivity';
import { useRoute, useRouter } from '@core/routing/router';
import { useRuntimeConfig, useSiteConfig } from '@core/runtime-config';
import {
  useScript,
  useScriptClarity,
  useScriptGoogleAnalytics,
  useScriptMetaPixel,
  useScriptTikTokPixel,
  useScriptTriggerConsent,
} from '@core/scripts';
import { useUserSession } from '@core/session';
import { RSS_FEED_PATHS } from '@shared/constants/feeds';
import type { RssFeedKind } from '@shared/constants/feeds';
import { GSIAuthProcess } from '@shared/constants/index';
import { localizedPath } from '@shared/i18n/locale-from-path';
import type { CursorState } from '@shared/types/pagination';
import { GSI_CLIENT_SCRIPT } from '@shared/constants/google-sign-in';
import { iconMimeType } from '@shared/utils/icon-type';
import { storeTitle } from '@shared/utils/store-title';
import { useAuthStore } from '@app/stores/auth';
import { useTenantStore } from '@app/stores/tenant';
import { tryAdvanceToPendingFlow } from '@app/utils/auth';
import { postCookieConsentEvent } from '@app/utils/cookie-consent-events';
import { eraseCookies } from '@app/utils/erase-cookies';
import { handleAllAuthClientError } from '@app/utils/error';
import { withPageQuery } from '@app/utils/page-link';
import { generateInitialCursorState } from '@app/utils/pagination';
import { afterLoadWhenIdle, afterNextPaint } from '@app/utils/scheduling';
import {
  gateLocaleHeadByTenant,
  pointHeadAtDocument,
  pointHeadAtPage,
  rebaseLocaleHeadOrigins,
} from '@app/utils/seo-head';
import useAllAuthAuthentication from './use-all-auth-authentication';
import { useCookieControl } from './use-cookie-control';
import { useDocumentLocales } from './use-document-locales';
import { useGoogleAds } from './use-google-ads';
import { GOOGLE_TAG_DEFAULT_CONSENT, googleTagIds } from './use-google-tag';
import { useHtmlLanguage } from './use-html-language';
import { useIsPlatformTenant } from './use-is-platform-tenant';
import { useCanonicalListPage } from './use-list-page';
import { keepMarketingOptOutForProvider } from './use-marketing-opt-out';
import { usePageHold } from './use-page-hold';
import { useRecordingHold } from './use-recording-hold';
import { useStorageConsent, useTrackingAllowed } from './use-storage-consent';
import { useStoreFeature } from './use-store-feature';
import { useTenantBranding } from './use-tenant-branding';

export function setupPageHeader() {
  const route = useRoute();
  const publicConfig = useRuntimeConfig().public;
  const siteConfig = useSiteConfig();
  const { $i18n } = useApp();
  const tenantStore = useTenantStore();
  const { ogImageUrl } = useTenantBranding();
  const isPlatformTenant = useIsPlatformTenant();

  const siteUrl = siteConfig.url;

  // Tenant branding with env-level fallback. The computed values stay reactive
  // so switching tenants re-renders the head.
  const title = computed(() => tenantStore.storeName() || publicConfig.appTitle);
  const logo = computed(() => ogImageUrl());
  const favicon = computed(() => tenantStore.faviconUrl());

  const rawI18nHead = useLocaleHead();
  // i18n's baseUrl is platform-static: rebase its canonical/hreflang/og URLs
  // onto the tenant's own origin so no tenant page carries the platform host.
  // Its locale list is platform-static too: the alternates are then gated on
  // the locales THIS tenant serves (`Tenant.available_locales` via
  // tenantAllowedLocales), so a Greek-only store never advertises the `/en/**`
  // its locale middleware answers 404 for, the same gate the sitemap applies
  // (`backend/app/seo/listed_locales.py`). A page rendering a document declares
  // which locales it exists in and where it lives (useDocumentLocales); the
  // hreflang set then covers only those, and the canonical and every alternate
  // are rebuilt from the document's own URLs: on a locale the document is NOT
  // in the canonical names the one it IS in, the tenant's default first, which
  // is also the order the page itself falls back in, so the fallback render is
  // never indexed as a second copy.
  const { forCurrentRoute: document, urlFor, canonicalLocale } = useDocumentLocales();
  const canonicalPage = useCanonicalListPage();
  const i18nHead = computed(() => {
    const rebased = tenantStore.primaryDomain()
      ? rebaseLocaleHeadOrigins(rawI18nHead(), publicConfig.baseUrl as string, `https://${tenantStore.primaryDomain()}`)
      : rawI18nHead();
    const declared = document()?.locales;
    const allowed = declared
      ? tenantStore.availableLocales().filter((code) => (declared as readonly string[]).includes(code))
      : tenantStore.availableLocales();
    const gated = gateLocaleHeadByTenant(rebased, allowed);
    // Only a paginated public list that calls `useListPage` keeps `?page`
    // (from page 2 on, and only when unfiltered); every other page and
    // every filtered/sorted view has `canonicalPage === 1` and strips the
    // query. `urlFor` applies the same rule for declared documents.
    return declared && declared.length > 0
      ? pointHeadAtDocument(gated, urlFor, canonicalLocale())
      : pointHeadAtPage(gated, canonicalPage());
  });

  // Connection hints for the one origin the page's images load from: the
  // tenant's own white-label media origin when it has one, otherwise the
  // platform one from runtimeConfig, the same resolution useMediaStreamBaseUrl
  // uses. Set at runtime, as the build has no env. The static origin gets no
  // hint: the browser never fetches from it, because ImgWithFallback and
  // useHtmlContent send static paths through the media origin. No `crossorigin`
  // either: `<img>` requests are no-cors, and a browser only reuses a
  // preconnected socket for a request in the same mode.
  const assetOriginLinks = computed(() => {
    const href = tenantStore.assetsDomain()
      ? `https://${tenantStore.assetsDomain()}`
      : (publicConfig.mediaStreamOrigin as string | undefined);
    return href ? [{ rel: 'preconnect' as const, href }] : [];
  });

  // RSS autodiscovery (RSS Board): the store's feeds, each with a title of
  // its own so a reader can tell them apart. Both are blog feeds first
  // (`backend/app/routes/documents/feeds.py` answers 404 without the blog); the
  // store feed is advertised only with the catalogue, where it adds products
  // and so differs from the blog feed.
  const blogEnabled = useStoreFeature('blog');
  const catalogueEnabled = useStoreFeature('catalogue');
  const feedLinks = computed(() => {
    if (!blogEnabled()) return [];
    // In the page's language: an English page offers the English feeds.
    const feed = (kind: RssFeedKind) => ({
      rel: 'alternate' as const,
      type: 'application/rss+xml',
      title: $i18n.t(`feeds.${kind}`, { name: siteConfig.name }),
      href: `${siteUrl}${localizedPath($i18n.locale(), RSS_FEED_PATHS[kind])}`,
    });
    return [...(catalogueEnabled() ? [feed('store')] : []), feed('blog')];
  });

  const colorMode = useColorMode();
  const colorScheme = computed(() => (colorMode.value() === 'dark' ? 'dark light' : 'light dark'));
  useHtmlLanguage();

  useSeoMeta({
    title: () => title(),
    ogUrl: () => withPageQuery(`${siteUrl}${route.path}`, canonicalPage()),
    ogTitle: '%s',
    ogType: 'website',
    ogSiteName: () => siteConfig.name,
    ogImage: () => logo(),
    // No twitter:title / description / image: X reads the og: tags when
    // they are absent, so a page states its card once, in og:. Defaults
    // here outlived every page that set og: but not twitter: (the
    // category and products pages showed the store's name and logo).
    twitterCard: 'summary',
    applicationName: () => title(),
    // author/creator/publisher and the site-verification tokens are
    // per-STORE data (``Tenant.seo_author`` / ``google_site_verification``
    // / ``pinterest_domain_verify``): a verification token grants an
    // account ownership of whatever domain emits it, so each store
    // carries its own and nothing falls back to another store's. The
    // ms-application icon files are bundled platform assets, gated on
    // the platform tenant like the favicon set below.
    author: () => tenantStore.seoAuthor() || undefined,
    creator: () => tenantStore.seoAuthor() || undefined,
    publisher: () => tenantStore.seoAuthor() || undefined,
    mobileWebAppCapable: 'yes',
    appleMobileWebAppCapable: 'yes',
    msapplicationConfig: () => (isPlatformTenant() ? '/platform-favicon/browserconfig.xml' : undefined),
    msapplicationTileImage: () => (isPlatformTenant() ? '/platform-favicon/ms-icon-150x150.png' : undefined),
    googleSiteVerification: () => tenantStore.googleSiteVerification() || undefined,
    colorScheme: colorScheme,
    // og:locale and og:locale:alternate come from the gated i18n head
    // below (useLocaleHead emits both under its own keys, which win the
    // dedupe against anything set here) — declaring them again here
    // would only re-advertise the platform locale list.
  });

  useHead((): ResolvableHead => ({
    title: title(),
    // The store's name once, never after a title that already ends with
    // it (`storeTitle`). A page that wants its bare title sets its own
    // `titleTemplate: '%s'`, which wins over this one.
    titleTemplate: (pageTitle?: string) => storeTitle(pageTitle, siteConfig.name),
    templateParams: {
      siteName: siteConfig.name,
    },
    link: [
      ...(i18nHead().link || []),
      // Icon links are tenant-scoped end-to-end: the platform tenant
      // renders its full static set, a branded tenant renders its own
      // faviconUrl, and an unbranded tenant renders NONE — another
      // store's brand must never appear in a tenant's tab/bookmarks
      // (the static files themselves are tenant-gated by
      // `backend/app/middleware/tenant_favicon.py`).
      ...(isPlatformTenant()
        ? [
            { rel: 'icon' as const, href: '/platform-favicon/favicon.ico', sizes: 'any' },
            { rel: 'icon' as const, type: 'image/png', href: '/platform-favicon/favicon.png' },
            { rel: 'icon' as const, type: 'image/svg+xml', href: '/platform-favicon/logo.svg', key: 'tenant-favicon' },
            { rel: 'icon' as const, type: 'image/png', href: '/platform-favicon/favicon-16x16.png' },
            { rel: 'apple-touch-icon' as const, href: '/platform-favicon/apple-touch-icon.png' },
          ]
        : favicon()
          ? [
              // The type the store's file really is: a PNG declared as
              // image/x-icon is a type a browser may refuse to use.
              { rel: 'icon' as const, type: iconMimeType(favicon()), href: favicon(), key: 'tenant-favicon' },
              { rel: 'apple-touch-icon' as const, href: favicon() },
            ]
          : []),
      ...assetOriginLinks(),
      ...feedLinks(),
    ] as ResolvableHead['link'],
    meta: [
      ...(i18nHead().meta || []),
      ...(tenantStore.pinterestDomainVerify()
        ? [
            {
              name: 'p:domain_verify',
              content: tenantStore.pinterestDomainVerify(),
            },
          ]
        : []),
      ...(tenantStore.bingSiteVerification()
        ? [
            {
              name: 'msvalidate.01',
              content: tenantStore.bingSiteVerification(),
            },
          ]
        : []),
    ],
  }));
}

export function setupCursorState() {
  return useState<CursorState>('cursor-state', () => generateInitialCursorState());
}

export function setupGoogleAnalyticsConsent() {
  const tenantStore = useTenantStore();
  // Tenant-only — no platform/env fallback (every tenant provisions its
  // own GA property; a shared id would mix analytics across merchants).
  // ONE Google tag serves both GA4 and Google Ads: gtag.js is loaded
  // with whichever id the store has (GA4 first), and the other is
  // attached with gtag('config') below. Skipped entirely when the store
  // has neither, so 173KB of gtag.js is not fetched for nothing. See
  // useGoogleTag for the id rules.
  const { gaId, adsId, tagId } = googleTagIds({
    gaTrackingId: tenantStore.gaTrackingId(),
    googleAdsConversionId: tenantStore.googleAdsConversionId(),
  });
  if (!tagId) return;
  if (isServer) return;

  // Consent Mode's basic implementation: the tag loads only once the visitor
  // grants one of the two categories it serves. Nothing reaches Google before
  // that, or after a refusal. The advanced one sent cookieless hits with the
  // page's address for every visitor (support.google.com/analytics/answer/9976101).
  const analyticsConsent = useStorageConsent('analytics_storage');
  const adConsent = useAdStorageConsent();
  const trigger = useScriptTriggerConsent({
    consent: computed(() => analyticsConsent() || adConsent()),
    // gtag's evaluation is one ~180 ms task on a phone-class CPU (4x slowdown),
    // followed by ~50-150 ms timer tasks of its own. Loaded on the visitor's
    // first tap, a second tap in that window cost 176-320 ms of INP against 16
    // ms with gtag blocked. So it waits until the page has fully loaded (the
    // LCP image included) and the main thread is next idle, when a visitor is
    // reading rather than tapping.
    postConsentTrigger: () => afterLoadWhenIdle(),
  });

  const { consent, proxy } = useScriptGoogleAnalytics({
    id: tagId,
    scriptOptions: {
      trigger,
      // No warmup at all: the default emitted a rel=preload for the script,
      // and a preconnect would contact Google before the visitor has decided.
      warmupStrategy: false,
    },
    defaultConsent: GOOGLE_TAG_DEFAULT_CONSENT,
  });

  // The second product on the same tag. Pushed onto the dataLayer right
  // after registration, so it lands after the tag's own gtag('js') +
  // gtag('config', tagId) and before any conversion event, the order of
  // Google's own snippet. With only an Ads id, tagId IS the Ads id and this is
  // a no-op.
  if (gaId && adsId) {
    proxy.gtag('config', adsId);
  }

  // Page-view conversion, when the store has a label for it. gtag's
  // config sends GA4's own page_view and GA4 Enhanced Measurement
  // follows history changes on its own, so this is Ads-only: a
  // conversion per navigation, including the first render.
  const googleAds = useGoogleAds();
  if (googleAds.hasConversion('page_view')) {
    const router = useRouter();
    googleAds.trackPageView();
    router.afterEach((to, from) => {
      if (to.fullPath !== from.fullPath) googleAds.trackPageView();
    });
  }

  const { cookiesEnabledIds, isConsentGiven } = useCookieControl();

  const updateConsent = (current: string[] | undefined) => {
    if (!consent || !isConsentGiven()) return;
    const status = (field: string) => (current?.includes(field) ? ('granted' as const) : ('denied' as const));
    consent.update({
      ad_storage: status('ad_storage'),
      ad_user_data: status('ad_user_data'),
      ad_personalization: status('ad_personalization'),
      analytics_storage: status('analytics_storage'),
      functionality_storage: status('functionality_storage'),
      personalization_storage: status('personalization_storage'),
    });
  };

  // The decision the visitor arrived with is queued at once, ahead of the
  // tag's first hits.
  updateConsent(cookiesEnabledIds());
  // A decision made on the page is a tap on the cookie banner or dialog.
  // Once gtag has loaded, `consent update` runs its listeners and sends
  // the hits it held back synchronously: ~260 ms of the banner's Accept
  // at a 6x-slowed CPU, inside the click. Waiting for the next paint lets the
  // banner close first.
  watch(
    () => cookiesEnabledIds(),
    async (current) => {
      await afterNextPaint();
      updateConsent(current);
    },
  );
}

/** The gate shared by the ad pixels (Meta, TikTok, OpenAI). */
const useAdStorageConsent = () => useStorageConsent('ad_storage');

/**
 * Initialise the Meta Pixel: single source of truth for the registration.
 * Called from `app.ts` once per app instance.
 *
 * Loading lifecycle:
 *
 * - `adConsent` is the boolean "user has given ad_storage consent in the cookie
 *   banner", recomputed when the banner state changes.
 * - `useScriptTriggerConsent({ consent: adConsent })` is the binary script-load
 *   gate. The script tag is injected into the DOM only after `adConsent` flips
 *   true. It gates the load only: `setupConsentWithdrawal` is what stops a
 *   script already loaded. A vendor-side default of 'denied' would gate
 *   nothing.
 *
 * No-op when the tenant's `metaPixelId` is not provisioned: the cookie banner
 * stays untouched and `useMetaPixel` consumers receive a no-op proxy.
 */
export function setupMetaPixelConsent() {
  const tenantStore = useTenantStore();
  // Tenant-only — no platform/env fallback (every tenant provisions its
  // own Pixel; a shared id would mix ad accounts across merchants).
  const pixelId = tenantStore.metaPixelId();
  if (!pixelId) return;

  // The pixel only loads in the browser, so the whole registration is skipped
  // on the server.
  if (isServer) return;

  const trigger = useScriptTriggerConsent({ consent: useAdStorageConsent() });

  const { proxy } = useScriptMetaPixel({
    id: pixelId,
    // bundle:false — bundling downloads the vendor script into the
    // shared image at BUILD time; for gtag the asset even embeds the
    // building tenant's container config. Multi-tenant analytics load
    // from the vendor at runtime with the tenant's own id (CSP already
    // allows the origins).
    scriptOptions: { trigger },
  });

  // Opt the pixel out of Meta's automatic setup. Its document click
  // listener reads the tapped element's text and features on EVERY tap,
  // 120-196 ms of each tap on a 6x-slowed phone profile, and the longest script
  // in 9 of 140 slow-tap
  // reports in 30 days. Events this store sends itself (PageView, ViewContent,
  // AddToCart and the rest, with their CAPI event ids) are unaffected; only the
  // clicks Meta infers on its own (`SubscribedButtonClick`) stop. The proxy
  // replays the call once the consent trigger has loaded fbevents.js.
  proxy.fbq('set', 'autoConfig', false, pixelId);
}

/**
 * Initialise the TikTok Pixel: single source of truth for the registration,
 * mirroring `setupMetaPixelConsent` above: same consent-trigger lifecycle (the
 * script tag is injected only after the customer grants `ad_storage`) and same
 * client-only posture. Called from `app.ts` once per app instance.
 *
 * No-op when the tenant's `tiktokPixelId` is not provisioned: the cookie banner
 * stays untouched and `useTikTokPixel` consumers receive a no-op proxy.
 */
export function setupTikTokPixelConsent() {
  const tenantStore = useTenantStore();
  // Tenant-only — no platform/env fallback (every tenant provisions its
  // own Pixel; a shared id would mix ad accounts across merchants).
  const pixelId = tenantStore.tiktokPixelId();
  if (!pixelId) return;
  if (isServer) return;

  const trigger = useScriptTriggerConsent({ consent: useAdStorageConsent() });

  useScriptTikTokPixel({
    id: pixelId,
    // bundle:false — bundling downloads the vendor script into the
    // shared image at BUILD time; for gtag the asset even embeds the
    // building tenant's container config. Multi-tenant analytics load
    // from the vendor at runtime with the tenant's own id (CSP already
    // allows the origins).
    scriptOptions: { trigger },
  });

  // Opt out of TikTok's automatic events, as of Meta's above: once a store
  // turns them on in TikTok, each tap on a button sends the button's text,
  // value and place, a quiz's answer too. The option is the second argument
  // of TikTok's own `ttq.load(id, options)`, which the registry does not take
  // and leaves empty; TikTok's script reads it as it loads. The events this
  // store sends itself are unaffected.
  window.ttq._o = { ...window.ttq._o, [pixelId]: { autoConfig: false } };
}

/** Its visitor and its session (learn.microsoft.com/clarity/setup-and-installation/clarity-cookies). */
const CLARITY_COOKIES = ['_clck', '_clsk'];

/**
 * Initialise Microsoft Clarity, which records how shoppers use the store,
 * so it is an analytics service: the tag loads only once the customer
 * grants ``analytics_storage``, never before they answer the banner.
 *
 * The registry's ``defaultConsent`` and ``consent.set`` wrap Clarity's
 * deprecated first API, so the decision is sent as ``consentv2``, which
 * Clarity requires for visitors from the EEA, the UK and Switzerland
 * (learn.microsoft.com/clarity/setup-and-installation/clarity-consent-api-v2).
 *
 * A withdrawal holds the recording (``setupConsentWithdrawal``, below), so
 * Clarity is stopped by the time this hears of it, and its cookies are erased
 * here. Not with its own ``consent`` and ``false``: whatever its documentation
 * says, that starts it again a moment later, without cookies, and it goes on
 * sending (``consentv2`` in clarity-js).
 *
 * Content is masked by ``data-clarity-mask`` on the private parts of the
 * store, because Clarity's default mode hides only numbers and email addresses.
 *
 * A mask hides words, not which option is chosen or where a press lands. So
 * while a page asks not to be recorded (``useRecordingHold``) Clarity is
 * stopped, and starts again once the page is gone, with ``stop`` and ``start``
 * of its client (clarity-js, ``src/clarity.ts``). While it is stopped, and
 * before it has loaded, a call waits in its queue and runs right after the
 * next start: a ``stop`` that waits ends that start before anything of the
 * page is sent. The tag loads after the page is live, so the first page's hold
 * is known by then.
 *
 * No-op when the tenant's ``clarityProjectId`` is not provisioned.
 */
export function setupClarityConsent() {
  const tenantStore = useTenantStore();
  // Tenant-only — no platform/env fallback (a shared project would mix
  // the recordings of every merchant's shoppers).
  const projectId = tenantStore.clarityProjectId();
  if (!projectId) return;
  if (isServer) return;

  const analyticsConsent = useStorageConsent('analytics_storage');
  const adConsent = useAdStorageConsent();
  const trigger = useScriptTriggerConsent({
    consent: analyticsConsent,
    postConsentTrigger: 'onNuxtReady',
  });

  const { proxy } = useScriptClarity({
    id: projectId,
    // bundle:false — see ``setupMetaPixelConsent``.
    scriptOptions: { trigger },
  });

  const { held } = useRecordingHold();
  // One `stop` for one `start`: a second would wait in the queue and end the
  // recording that the next `start` begins.
  let stopped = false;
  const startAgain = () => {
    if (!stopped || held() || !analyticsConsent()) return;
    stopped = false;
    proxy.clarity('start', {});
  };
  watch(
    held,
    async () => {
      if (held()) {
        if (!stopped) proxy.clarity('stop');
        stopped = true;
        return;
      }
      // Clarity reads the page as it starts: the part must be out of it.
      await nextRender();
      startAgain();
    },
    { flush: 'sync' },
  );
  // Clarity starts itself on a page restored from the back/forward cache.
  useEventListener(window, 'pageshow', (event) => {
    if (event.persisted && stopped && analyticsConsent()) proxy.clarity('stop');
  });

  watch(
    [analyticsConsent, adConsent],
    async ([analytics, ads], previous) => {
      if (!analytics) {
        // At once, so the cookies are gone before the reload that follows.
        if (!previous?.[0]) return;
        eraseCookies(CLARITY_COOKIES);
        return;
      }
      // Waiting for the next paint lets the banner close first, as for gtag.
      await afterNextPaint();
      startAgain();
      proxy.clarity('consentv2', {
        ad_Storage: ads ? 'granted' : 'denied',
        analytics_Storage: 'granted',
      });
    },
    { immediate: true },
  );
}

/**
 * Stop what a withdrawn consent had let run, by loading the page again.
 *
 * The consent trigger gates a tag's load and nothing after it, so a pixel or
 * Clarity already loaded keeps running, and this store moves between pages
 * without leaving the document. Their own APIs do not reliably stop them. A
 * new document is the one thing that does: the gates are closed, so no tag is
 * injected. It waits for the next paint, by when the decision is in its
 * cookies (``useCookieConsent().save()``,
 * ``components/chrome/cookie-consent.ts``) and the
 * (``afterNextPaint`` waits for no frame there). A page with something under way
 * (``usePageHold``: an order being placed) is loaded again as soon as that ends,
 * and not when the hold only changes hands, as the order's automatic retry has it.
 * Meanwhile our own events each ask for the consent, Google's tag is told, and
 * the recording is held (``useRecordingHold``) from the withdrawal on: at once,
 * so that Clarity is stopped before its own setup hears of it.
 *
 * A decision that no longer is one (the marker removed or stale, or a service it
 * never covered) counts as withdrawn too: the ids are then ``undefined``, which
 * is the loss this watches for.
 */
export function setupConsentWithdrawal() {
  if (isServer) return;
  const { cookiesEnabledIds, moduleOptions } = useCookieControl();
  const optional = moduleOptions.cookies.optional.map((cookie) => cookie.id);
  const { held } = usePageHold();
  const withdrawn = signal(false);
  useRecordingHold().holdWhile(() => withdrawn());

  watch(
    cookiesEnabledIds,
    async (current, previous) => {
      if (!optional.some((id) => previous?.includes(id) && !current?.includes(id))) return;
      withdrawn.set(true);
      await afterNextPaint();
      await until(held).toBe(false, { flush: 'post' });
      window.location.reload();
    },
    { flush: 'sync' },
  );
}

/**
 * Initialise the OpenAI / ChatGPT Ads conversion pixel (``oaiq``).
 *
 * Same consent lifecycle and client-only posture as the two pixels
 * above; the difference is that there is no OpenAI entry among the vendor
 * scripts (`core/scripts`), so this uses the generic `useScript` with the same
 * `useScriptTriggerConsent` trigger. The script tag is injected only after the
 * shopper grants `ad_storage`. The trigger owns the load, so there is no manual
 * `grant()` watcher.
 *
 * No-op when the tenant's ``openaiPixelId`` is not provisioned, which
 * also keeps ``bzrcdn.openai.com`` out of the CSP for stores that do
 * not advertise on ChatGPT.
 *
 * ``debug`` is NOT enabled. OpenAI's own snippet ships
 * ``debug: true``, which logs every event to the console on a live
 * storefront.
 */
export function setupOpenAIPixelConsent() {
  const tenantStore = useTenantStore();
  // Tenant-only — no platform/env fallback (every tenant provisions its
  // own Pixel; a shared id would mix ad accounts across merchants).
  const pixelId = tenantStore.openaiPixelId();
  if (!pixelId) return;
  if (isServer) return;

  const trigger = useScriptTriggerConsent({ consent: useAdStorageConsent() });

  useScript(
    {
      // The SDK URL as OpenAI documents it. Their pasted snippet
      // carried a stray trailing character on this URL; the tenant
      // field validator rejects a malformed id for the same reason.
      src: 'https://bzrcdn.openai.com/sdk/oaiq.min.js',
      async: true,
      crossorigin: false,
    },
    {
      trigger,
      beforeInit() {
        const w = window as unknown as {
          oaiq?: ((...args: unknown[]) => void) & { q?: unknown[] };
        };
        if (w.oaiq) return;
        const queue: ((...args: unknown[]) => void) & { q?: unknown[] } = (...args: unknown[]) => {
          queue.q!.push(args);
        };
        queue.q = [];
        w.oaiq = queue;
        queue('init', { pixelId });
      },
    },
  );
}

/**
 * Telemetry hook for the cookie banner — emits ``banner_shown`` only,
 * forming the denominator of the accept-rate metric.
 *
 * The banner shows while no decision counts (``isConsentGiven`` is
 * ``false``: none on record, one recorded under an older category
 * marker, or one that does not cover a service the store lists now).
 * Per-session dedup via ``sessionStorage`` ensures a single visit with
 * N pageviews counts as one impression, not N.
 *
 * ``consent_decision`` comes from ``useCookieConsent().save()`` in the
 * tab where the visitor decided, never from another tab's change or a
 * restored page.
 */
const COOKIE_BANNER_SEEN_KEY = 'cookie_banner_seen';

export function setupCookieConsentTracking() {
  if (isServer) return;

  const { isConsentGiven } = useCookieControl();
  const tenantStore = useTenantStore();

  // The banner is not drawn for a store with no optional service,
  // so there is no impression to count.
  const bannerDrawn = () => tenantStore.hasOptionalServices();

  onMounted(() => {
    if (isConsentGiven() || !bannerDrawn()) return;
    try {
      if (window.sessionStorage.getItem(COOKIE_BANNER_SEEN_KEY)) return;
      window.sessionStorage.setItem(COOKIE_BANNER_SEEN_KEY, '1');
    } catch {
      // Private-mode browsers may throw on sessionStorage access —
      // proceed without dedup rather than miss the impression.
    }
    void postCookieConsentEvent({ event: 'banner_shown' });
  });
}

export function setupSocialLogin() {
  const config = useRuntimeConfig();
  const { loggedIn } = useUserSession();
  // One-Tap is a LOGIN aid: skip loading the GSI script entirely for
  // authenticated sessions. The onLoaded prompt below re-checks loggedIn for a
  // session that arrives late.
  if (!config.public.googleGsiEnable || loggedIn()) return;
  // No customer accounts, nothing to sign in to.
  if (!useStoreFeature('customerAccounts')()) return;

  // GSI is client-only (its button and `onLoaded` callback mean nothing on the
  // server), so the whole setup is skipped there.
  if (isServer) return;
  // A Google script like any other: it stays off an address holding a secret.
  if (!useTrackingAllowed()()) return;

  const { config: authConfig } = useAuthStore();
  const { providerToken } = useAllAuthAuthentication();
  const nuxtApp = useApp();
  const router = useRouter();

  const gsi = useScript(
    {
      src: GSI_CLIENT_SCRIPT,
      async: true,
      defer: true,
      referrerpolicy: false,
      crossorigin: false,
    },
    {
      use() {
        // @ts-expect-error: nothing declares Google's `window.google`.
        return window.google?.accounts?.id;
      },
    },
  );

  gsi.onLoaded(() => {
    const provider = authConfig()?.socialaccount?.providers.find((p) => p.id === 'google');
    if (!loggedIn() && provider && gsi.instance) {
      async function handleCredentialResponse(response: { credential: string }) {
        // The page the prompt was answered on, before `auth:change` moves on.
        const fromPath = router.currentRoute().path;
        try {
          // One Tap may answer over a sign-up form with its box ticked. The
          // cookie is written a tick later, and this request must carry it.
          nuxtApp.runWithContext(keepMarketingOptOutForProvider);
          await nextRender();
          await providerToken({
            provider: provider ? provider.id : '',
            token: {
              id_token: response.credential,
              client_id: provider?.client_id ? provider.client_id : '',
            },
            process: GSIAuthProcess.LOGIN,
          });
        } catch (error) {
          // GSI calls back from its own script, outside any component:
          // give the navigation and toast helpers the app's context. A
          // pending flow (signup, 2FA) is the next step, not a failure.
          await nuxtApp.runWithContext(async () => {
            if (await tryAdvanceToPendingFlow(error, { fromPath })) return;
            handleAllAuthClientError(error);
          });
        }
      }

      if (gsi.instance) {
        gsi.proxy.initialize({
          client_id: provider.client_id || '',
          callback: handleCredentialResponse,
        });
        gsi.proxy.prompt();
      }
    }
  });
}
