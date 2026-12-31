import { Component, computed, isDevMode } from '@angular/core';
import { withTrailingSlash } from 'ufo';
import { ErrorCapture } from '@core/error-capture';
import { useRobotsRule, useSeoMeta } from '@core/head';
import { useI18n, useLocalePath } from '@core/i18n';
import { watch } from '@core/reactivity';
import { LayoutOutlet } from '@core/routing/layout-outlet';
import { PageOutlet } from '@core/routing/page-outlet';
import { RouteAnnouncer } from '@core/routing/route-announcer';
import { useRuntimeConfig, useSiteConfig } from '@core/runtime-config';
import {
  createSitePathResolver,
  defineOrganization,
  defineWebPage,
  defineWebSite,
  useSchemaOrg,
} from '@core/schema-org';
import { useUserSession } from '@core/session';
import { UiApp } from '@ui/app/app';
import { UiDynamic } from '@ui/core/dynamic';
import { WEEK_DAY_KEYS } from '@shared/utils/business-hours';
import type { WeekDayKey } from '@shared/utils/business-hours';
import { LEGAL_ROUTE_SLUGS } from '@shared/utils/legal-pages';
import { LoadingIndicator } from '@app/components/loading-indicator';
import {
  setupClarityConsent,
  setupConsentWithdrawal,
  setupCookieConsentTracking,
  setupCursorState,
  setupGoogleAnalyticsConsent,
  setupMetaPixelConsent,
  setupOpenAIPixelConsent,
  setupPageHeader,
  setupSocialLogin,
  setupTikTokPixelConsent,
} from '@app/composables/setups';
import { useAuthPreviewMode } from '@app/composables/use-auth-preview-mode';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useBusinessHours } from '@app/composables/use-business-hours';
import { useChunkFailureBoundary } from '@app/composables/use-chunk-failure-boundary';
import { useFooterContentPages } from '@app/composables/use-footer-content-pages';
import { useLostPartNotice } from '@app/composables/use-lost-part';
import { useMerchantIdentity } from '@app/composables/use-merchant-identity';
import { useShippingPolicy } from '@app/composables/use-shipping-policy';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreLocation } from '@app/composables/use-store-location';
import { useStoreSettings } from '@app/composables/use-store-settings';
import { useTenantBranding } from '@app/composables/use-tenant-branding';
import { useWithdrawalHold } from '@app/composables/use-withdrawal';
import type { SupportedLocale } from '@app/i18n/locales';
import { useTenantStore } from '@app/stores/tenant';
import { APP_TOASTER } from '@app/utils/app-toaster';
import {
  merchantReturnPolicySchema,
  returnFees,
  returnWindowDays,
  shippingServicesSchema,
} from '@app/utils/organization-policies';
import { organizationSchemaType } from '@app/utils/organization-type';
import { shareImageMeta } from '@app/utils/share-image';
import { resolveChrome } from '@app/utils/variant-registry';
import { websiteTranslations } from '@app/utils/website-translations';

const SCHEMA_DAY_NAMES: Record<WeekDayKey, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

@Component({
  selector: 'app-root',
  imports: [LayoutOutlet, LoadingIndicator, PageOutlet, RouteAnnouncer, UiApp, UiDynamic],
  host: { 'data-host': '' },
  providers: [ErrorCapture],
  templateUrl: './app.html',
})
export class App {
  protected readonly APP_TOASTER = APP_TOASTER;

  // The page builder's own pages, the editor and the store page it shows as
  // its preview, are no shopper's visit (`useBuilderSurface`): no analytics,
  // no ad pixels, no consent banner to answer, no sign-in prompt, and never
  // indexed. A preview would otherwise count every staff edit as a visit.
  protected readonly builderSurface = useBuilderSurface();

  private readonly authPreviewMode = useAuthPreviewMode();
  private readonly userSession = useUserSession();
  private readonly config = useRuntimeConfig();
  private readonly siteConfig = useSiteConfig();
  private readonly i18n = useI18n();
  private readonly tenantStore = useTenantStore();
  private readonly tenantBranding = useTenantBranding();

  // The consent banner and its preferences: one for every design (the
  // `cookie_consent` slot of `utils/variant-registry.ts` has no variant).
  // Mounted here rather than in a layout so every layout — checkout and
  // auth included — asks.
  protected readonly cookieConsent = computed(() => resolveChrome('cookie_consent', this.tenantStore.schemaName()));

  // Tenant-aware SEO metadata. `useSiteConfig` is the store's own already;
  // tenantStore exposes the branding fields (logo, store name) — the
  // env-level appTitle is only the no-tenant fallback.
  private readonly siteName = computed(() => this.tenantStore.storeName() || this.config.public.appTitle);

  private readonly siteLogo = computed(() => this.tenantBranding.ogImageUrl());

  // Tenant-only — no platform/env fallback (each tenant links its own
  // social accounts; a shared link would misattribute traffic).
  // Physical-store data (hours / geo / registered address) upgrades the
  // Organization node to LocalBusiness. The array of nodes is fixed, so
  // the switch lives in the '@type' field, which is read when the head is
  // written — after the setting fetches settle.
  private readonly businessHours = useBusinessHours();

  private readonly merchantIdentity = useMerchantIdentity();
  private readonly storeLocation = useStoreLocation();

  private readonly openingHoursSpecification = computed(() => {
    const schedule = this.businessHours.schedule();
    if (!schedule) return undefined;
    // Days sharing identical opens/closes collapse into one entry.
    const groups = new Map<string, { days: string[]; opens: string; closes: string }>();
    for (const day of WEEK_DAY_KEYS) {
      const entry = schedule[day];
      if (!entry) continue;
      const groupKey = `${entry.opens}-${entry.closes}`;
      const group = groups.get(groupKey) ?? { days: [], opens: entry.opens, closes: entry.closes };
      group.days.push(SCHEMA_DAY_NAMES[day]);
      groups.set(groupKey, group);
    }
    if (groups.size === 0) return undefined;
    return [...groups.values()].map((group) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: group.days,
      opens: group.opens,
      closes: group.closes,
    }));
  });

  private readonly geo = computed(() => {
    const location = this.storeLocation();
    return location ? { '@type': 'GeoCoordinates', latitude: location.lat, longitude: location.lng } : undefined;
  });

  private readonly postalAddress = computed(() => {
    const d = this.merchantIdentity.identity();
    if (!this.merchantIdentity.hasIdentity() || !d) return undefined;
    const streetAddress = [d.addressLine1, d.addressLine2]
      .map((part) => part?.trim())
      .filter(Boolean)
      .join(', ');
    if (!streetAddress && !d.city?.trim()) return undefined;
    return {
      '@type': 'PostalAddress',
      ...(streetAddress ? { streetAddress } : {}),
      ...(d.city?.trim() ? { addressLocality: d.city.trim() } : {}),
      ...(d.postalCode?.trim() ? { postalCode: d.postalCode.trim() } : {}),
      ...(d.country?.trim() ? { addressCountry: d.country.trim() } : {}),
    };
  });

  private readonly takesOrders = useStoreFeature('cart');

  private readonly organizationType = computed(() =>
    organizationSchemaType({
      takesOrders: this.takesOrders(),
      hasPhysicalStore: this.businessHours.hasData() || this.geo() !== undefined,
    }),
  );

  private readonly localePath = useLocalePath();
  private readonly resolveSitePath = createSitePathResolver({ canonical: true, absolute: true, withBase: true });

  // The store's shipping and return policies, from what it really offers
  // (Google's organization-level merchant policies). The return policy is
  // linked only once the store has published it; its terms (window, fees)
  // are stated for the countries the store ships to once the store has set
  // them (RETURN_WINDOW_DAYS, RETURN_FEES).
  private readonly footerContentPages = useFooterContentPages();

  private readonly shippingPolicy = useShippingPolicy();
  private readonly storeSettings = useStoreSettings();

  private readonly shippingServices = computed(() => {
    const services = shippingServicesSchema(this.shippingPolicy.data() ?? []);
    return services.length > 0 ? services : undefined;
  });

  private readonly merchantReturnPolicy = computed(() =>
    merchantReturnPolicySchema({
      link: this.footerContentPages.published().has(LEGAL_ROUTE_SLUGS['return-policy'])
        ? this.resolveSitePath(this.localePath('return-policy'))()
        : undefined,
      windowDays: returnWindowDays(this.storeSettings.values()?.returnWindowDays),
      fees: returnFees(this.storeSettings.values()?.returnFees),
      countries: [...new Set((this.shippingPolicy.data() ?? []).map((entry) => entry.countryCode))],
    }),
  );

  private readonly organizationNode = {
    ...defineOrganization({
      name: this.siteName,
      logo: this.siteLogo,
      sameAs: this.sameAsProfiles(this.tenantStore.socials()),
    }),
    '@type': this.organizationType,
    address: this.postalAddress,
    geo: this.geo,
    openingHoursSpecification: this.openingHoursSpecification,
    hasShippingService: this.shippingServices,
    hasMerchantReturnPolicy: this.merchantReturnPolicy,
  };

  // The WebSite and WebPage nodes are the store's own, naming only the
  // languages it serves. Each language is its own WebSite (`@id` per locale
  // home), related to the others. A non-default WebSite is not the
  // `#website` the schema library links pages and publishers to by default,
  // so both links are explicit.
  private readonly websiteIdFor = (code: SupportedLocale) =>
    `${this.resolveSitePath(this.localePath('index', code))()}#website`;

  private readonly currentLocale = computed(() => this.i18n.locale() as SupportedLocale);
  private readonly websiteId = computed(() => this.websiteIdFor(this.currentLocale()));

  private readonly translations = computed(() =>
    websiteTranslations(this.currentLocale(), this.tenantStore.availableLocales(), this.websiteIdFor),
  );

  // The translation relations are CreativeWork properties the WebSite
  // definer's input type does not declare, so they attach after it, the
  // same way the store's extras attach to the Organization node above.
  private readonly websiteNode = {
    ...defineWebSite({
      '@id': this.websiteId,
      url: () => this.resolveSitePath(this.localePath('index'))(),
      name: this.siteName,
      description: this.siteConfig.description,
      inLanguage: () => this.i18n.locales().find((l) => l.code === this.currentLocale())?.language,
      publisher: { '@id': () => `${withTrailingSlash(this.resolveSitePath('/')())}#identity` },
    }),
    workTranslation: () => this.translations().workTranslation,
    translationOfWork: () => this.translations().translationOfWork,
  };

  private readonly shareImage = computed(() => shareImageMeta(this.siteLogo(), this.siteName()));

  constructor() {
    setupPageHeader();
    setupCursorState();
    useChunkFailureBoundary();
    useLostPartNotice();
    useWithdrawalHold();
    if (this.builderSurface) {
      useRobotsRule(false);
    } else {
      setupGoogleAnalyticsConsent();
      setupMetaPixelConsent();
      setupTikTokPixelConsent();
      setupOpenAIPixelConsent();
      setupClarityConsent();
      setupConsentWithdrawal();
      setupCookieConsentTracking();
      setupSocialLogin();
    }
    watch(
      [this.userSession.loggedIn, this.userSession.user],
      ([l, u]) => {
        if (isDevMode()) return;
        this.authPreviewMode.enabled.set(!!(l && u?.isSuperuser));
      },
      { immediate: true },
    );
    useSchemaOrg([
      defineWebPage({
        isPartOf: { '@id': this.websiteId },
      }),
      this.websiteNode,
      this.organizationNode,
    ]);
    useSeoMeta({
      ogImage: () => this.shareImage().ogImage,
      ogImageAlt: () => this.shareImage().ogImageAlt,
    });
  }

  // The physical-store extras attach AFTER defineOrganization: their
  // values are signals of objects, read when the head is written, but the
  // definer's input type only admits them at leaf positions.
  // define* helpers just spread input + _resolver, so this is identical
  // to passing them in.
  // Every public profile the store has filled in. Its Discord link is an
  // invite, which can expire, not a page about the store.
  private sameAsProfiles({ discord: _invite, ...profiles }: Readonly<Record<string, string>>): string[] {
    return Object.values(profiles).filter(Boolean);
  }
}
