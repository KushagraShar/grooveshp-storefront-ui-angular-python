import type { StoreFeatureName } from '@shared/utils/store-feature';
/**
 * A `TenantConfig` payload that satisfies the generated `zTenantConfig`.
 *
 * The backend validates the answer of Django's store lookup on every
 * request (`backend/app/core/tenant.py`), so a stand-in for Django has to
 * serve a payload that passes the schema, or every request answers "Store
 * not found" — a failure that names neither the schema nor the field that
 * broke it. Kept here, in one place.
 */
/** A store with every feature on except the ones named. */
export function storeWithFeatures(off: readonly StoreFeatureName[] = [], domain = 'shop.test') {
  const config = validTenantConfig(domain);
  const features = Object.fromEntries(
    Object.keys(config.features).map((name) => [name, !off.includes(name as StoreFeatureName)]),
  ) as typeof config.features;
  return { ...config, features };
}

export function validTenantConfig(domain: string, overrides: Record<string, unknown> = {}) {
  return {
    schemaName: 'test',
    name: domain,
    storeName: domain,
    storeDescription: '',
    logoLightUrl: '',
    logoDarkUrl: '',
    faviconUrl: '',
    defaultLocale: 'el',
    defaultCurrency: 'EUR',
    primaryDomain: domain,
    apiDomain: domain,
    assetsDomain: domain,
    staticDomain: domain,
    blogCoverCropPosition: 'attention' as const,
    loyaltyEnabled: false,
    blogEnabled: false,
    promotionsEnabled: false,
    agentCommerceEnabled: true,
    agentHostedPaymentEnabled: true,
    agentPaymentInstruments: [],
    productFeedsEnabled: true,
    giftCardsEnabled: false,
    b2bEnabled: false,
    stripePublishableKey: '',
    vapidPublicKey: '',
    allowedCspSources: [],
    metaPixelId: '',
    tiktokPixelId: '',
    gaTrackingId: '',
    googleAdsConversionId: '',
    googleAdsPurchaseLabel: '',
    googleAdsAddToCartLabel: '',
    googleAdsBeginCheckoutLabel: '',
    googleAdsAddPaymentInfoLabel: '',
    googleAdsPageViewLabel: '',
    totpIssuer: '',
    socialsDiscord: '',
    socialsFacebook: '',
    socialsInstagram: '',
    socialsLinkedin: '',
    socialsPinterest: '',
    socialsReddit: '',
    socialsTiktok: '',
    socialsTwitter: '',
    socialsYoutube: '',
    // The store's features as Django resolves them; the plan-gated ones
    // follow the flags above (blog, loyalty, promotions, gift cards and
    // wholesale are off).
    features: {
      customerAccounts: true,
      blog: false,
      blogComments: false,
      productReviews: true,
      accountReviews: true,
      favourites: true,
      newsletter: true,
      feedback: true,
      loyalty: false,
      promotions: false,
      giftCards: false,
      wholesale: false,
      productSuggestions: true,
      productAlerts: true,
      b2bInvoicing: true,
      contactAttachments: true,
      chatWidget: true,
      staffAiAccess: false,
      priceHistory: true,
      catalogue: true,
      cart: true,
      // Django's default: a store turns notices on itself.
      webPush: false,
    },
    // The store's preferences as Django resolves them: each one's
    // declared value (`settings.EXTRA_SETTINGS_DEFAULTS`).
    preferences: {
      mobileBottomNav: true,
      stickyAddToCart: true,
      cartDrawerSuggestions: true,
      recentlyViewed: true,
      productAssurances: true,
      demoAccount: false,
      externalLinksNewTab: false,
      blogFaqFirstOpen: false,
      blogReadingAids: false,
      blogListen: false,
      newsSitemap: false,
      checkoutReminders: false,
    },
    // Spread last so a caller can turn on the flags its own scenario
    // needs (a second locale, the blog) without restating the other
    // ~50 fields the schema requires.
    ...overrides,
  };
}
