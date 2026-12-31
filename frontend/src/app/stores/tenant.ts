import { computed } from '@angular/core';
import { useState } from '@core/app-context';
import { defineStore } from '@core/store';
import { tenantAllowedLocales } from '@shared/i18n/tenant-locales';
import type { TenantConfig } from '@shared/openapi/types.gen';
import { optionalServiceNames, optionalServiceTable } from '@shared/utils/optional-services';
import { storeSiteName } from '@shared/utils/store-site-name';
import type { SupportedLocale } from '@app/i18n/locales';

export const useTenantStore = defineStore('tenant', () => {
  // Filled by `plugins/tenant.ts` before any other plugin runs.
  const config = useState<TenantConfig | null>('tenant', () => null);

  const schemaName = computed(() => config()?.schemaName ?? '');
  const storeName = computed(() => config()?.storeName ?? '');
  // The name the store's site goes by (`storeSiteName`), as its site
  // config carries it: a page renders only for a resolved store
  // (backend/app/middleware/tenant.py answers 404 "Store not found").
  const siteName = computed(() => (config() ? storeSiteName(config()!) : ''));
  const primaryDomain = computed(() => config()?.primaryDomain ?? '');
  const apiDomain = computed(() => config()?.apiDomain ?? '');
  const assetsDomain = computed(() => config()?.assetsDomain ?? '');
  const staticDomain = computed(() => config()?.staticDomain ?? '');
  const logoLightUrl = computed(() => config()?.logoLightUrl ?? '');
  const logoDarkUrl = computed(() => config()?.logoDarkUrl ?? '');
  const faviconUrl = computed(() => config()?.faviconUrl ?? '');
  const defaultLocale = computed(() => config()?.defaultLocale ?? '');
  // Locales this tenant serves. The API returns [] for a
  // single-language store, which is the default — normalise that to
  // just the default locale so consumers never special-case empty.
  // i18n routes exist for every platform locale regardless; this list is what
  // makes one REACHABLE. See middleware/locale-available.ts.
  const availableLocales = computed<SupportedLocale[]>(() => (config() ? tenantAllowedLocales(config()!) : []));
  const isMultilingual = computed(() => availableLocales().length > 1);
  const defaultCurrency = computed(() => config()?.defaultCurrency ?? 'EUR');
  // The carriers the store ships with, as the footer's "Delivered by" marks
  const shippingCarriers = computed(() => config()?.shippingCarriers ?? []);
  // Whether this store answers AI agents (MCP/UCP/ACP through the
  // gateway). Read by the trust-badges band, which must not let a
  // store advertise a surface it does not serve.
  const agentCommerceEnabled = computed(() => config()?.agentCommerceEnabled ?? false);
  const stripePublishableKey = computed(() => config()?.stripePublishableKey ?? '');
  // Minimum gap between two emailed codes. Undefined when the API does not
  // publish one: the resend timer then stays hidden, the action does not.
  const codeResendCooldownSeconds = computed(() => config()?.codeResendCooldownSeconds);

  // Analytics & tracking — empty string means "use platform fallback"
  const metaPixelId = computed(() => config()?.metaPixelId ?? '');
  const tiktokPixelId = computed(() => config()?.tiktokPixelId ?? '');
  const openaiPixelId = computed(() => config()?.openaiPixelId ?? '');
  const clarityProjectId = computed(() => config()?.clarityProjectId ?? '');
  const gaTrackingId = computed(() => config()?.gaTrackingId ?? '');
  // Google Ads conversion tracking — the id and one label per action
  // the storefront reports. Consumed by useGoogleAds; '' means the
  // action is not reported for this store.
  const googleAdsConversionId = computed(() => config()?.googleAdsConversionId ?? '');
  const googleAdsPurchaseLabel = computed(() => config()?.googleAdsPurchaseLabel ?? '');
  const googleAdsAddToCartLabel = computed(() => config()?.googleAdsAddToCartLabel ?? '');
  const googleAdsBeginCheckoutLabel = computed(() => config()?.googleAdsBeginCheckoutLabel ?? '');
  const googleAdsAddPaymentInfoLabel = computed(() => config()?.googleAdsAddPaymentInfoLabel ?? '');
  const googleAdsPageViewLabel = computed(() => config()?.googleAdsPageViewLabel ?? '');

  // The consent-gated services this store has provisioned: the banner, its
  // preferences and the footer's cookie entry read them, and so does the cookie
  // plugin (`optionalServiceTable`, `shared/utils/optional-services.ts`).
  const optionalServiceRows = computed(() => optionalServiceTable(config()));
  const optionalServices = computed(() => optionalServiceNames(config()));
  /** The provisioned services that load once any of these consent categories is granted. */
  const servicesLoadedBy = (categories: readonly string[]) =>
    optionalServiceRows()
      .filter((service) => service.loadedBy.some((category) => categories.includes(category)))
      .map((service) => service.name);
  const hasOptionalServices = computed(() => optionalServices().length > 0);

  // MFA — empty string means Django uses its own default issuer
  const totpIssuer = computed(() => config()?.totpIssuer ?? '');

  // Social links — tenant-only; an empty string means the store links
  // no account on that network, and every design leaves it out.
  const socials = computed(() => ({
    discord: config()?.socialsDiscord ?? '',
    facebook: config()?.socialsFacebook ?? '',
    instagram: config()?.socialsInstagram ?? '',
    linkedin: config()?.socialsLinkedin ?? '',
    pinterest: config()?.socialsPinterest ?? '',
    reddit: config()?.socialsReddit ?? '',
    tiktok: config()?.socialsTiktok ?? '',
    twitter: config()?.socialsTwitter ?? '',
    youtube: config()?.socialsYoutube ?? '',
  }));

  // The platform's own storefront — the ONE store that renders the brand
  // assets bundled in this image (``Tenant.is_platform_storefront``, a
  // row flag; never a hostname compared on the client). An absent
  // config (probes, prerender, the error page of an unknown host)
  // counts as platform so those surfaces keep the bundled brand.
  const isPlatform = computed(() => (config() ? (config()!.isPlatformStorefront ?? false) : true));

  // SEO attribution — per-store data, emitted only where set.
  const seoAuthor = computed(() => config()?.seoAuthor ?? '');
  const googleSiteVerification = computed(() => config()?.googleSiteVerification ?? '');
  const pinterestDomainVerify = computed(() => config()?.pinterestDomainVerify ?? '');
  const bingSiteVerification = computed(() => config()?.bingSiteVerification ?? '');

  return {
    config,
    isPlatform,
    seoAuthor,
    googleSiteVerification,
    pinterestDomainVerify,
    bingSiteVerification,
    schemaName,
    storeName,
    siteName,
    primaryDomain,
    apiDomain,
    assetsDomain,
    staticDomain,
    logoLightUrl,
    logoDarkUrl,
    faviconUrl,
    defaultLocale,
    availableLocales,
    isMultilingual,
    defaultCurrency,
    shippingCarriers,
    agentCommerceEnabled,
    stripePublishableKey,
    codeResendCooldownSeconds,
    metaPixelId,
    tiktokPixelId,
    openaiPixelId,
    clarityProjectId,
    gaTrackingId,
    googleAdsConversionId,
    optionalServices,
    servicesLoadedBy,
    hasOptionalServices,
    googleAdsPurchaseLabel,
    googleAdsAddToCartLabel,
    googleAdsBeginCheckoutLabel,
    googleAdsAddPaymentInfoLabel,
    googleAdsPageViewLabel,
    totpIssuer,
    socials,
  };
});
