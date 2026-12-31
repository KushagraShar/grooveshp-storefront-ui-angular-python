import { booleanAttribute, Component, computed, input, isDevMode, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import type { AppError } from '@core/async-data';
import { ContextNode } from '@core/context';
import { clearError } from '@core/error';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { isServer } from '@core/platform';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiMain } from '@ui/main/main';
import { UiToaster } from '@ui/toaster/toaster';
import { ChromeSectionGroup } from '@app/components/chrome/section-group';
import { ChromeSkipLink } from '@app/components/chrome/skip-link';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useTenantBranding } from '@app/composables/use-tenant-branding';
import { useTenantStore } from '@app/stores/tenant';
import { APP_TOASTER } from '@app/utils/app-toaster';
import { resolveChrome } from '@app/utils/variant-registry';
import { MESSAGES } from './error-screen.i18n';

/**
 * The storefront's error page — the 404 as the board draws it, and the
 * same frame for a server error or anything else.
 *
 * It is drawn outside every layout, so this body draws the store's own
 * chrome itself, resolved per tenant like the layout does: the header
 * above, the footer and the phone's tab bar below. Between them the
 * status code large, a line saying what happened, a search, and the two
 * ways out.
 */
@Component({
  selector: 'app-error-screen',
  imports: [
    ChromeSectionGroup,
    ChromeSkipLink,
    StorefrontAnchoredPage,
    UiAttrs,
    UiButton,
    UiCard,
    UiDynamic,
    UiIcon,
    UiInput,
    UiMain,
    UiSlot,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './error-screen.html',
})
export class ErrorScreen {
  readonly error = input<AppError>();

  /** Without the store's header and footer, which are around it already: a shared preview of the page. */
  readonly bare = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly String = String;
  protected readonly UiToaster = UiToaster;
  protected readonly APP_TOASTER = APP_TOASTER;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/ErrorScreen', MESSAGES);
    const localePath = useLocalePath();
    const tenantStore = useTenantStore();
    const { ogImageUrl } = useTenantBranding();
    const mobileNav = computed(() => resolveChrome('mobile_nav', tenantStore.schemaName()));
    const mobileBottomNavEnabled = useStorePreference('mobileBottomNav');
    const showDebug = isDevMode();
    const status = computed(() => this.error()?.status ?? 0);
    const kind = computed(() => (status() === 404 ? 'not_found' : status() >= 500 ? 'server' : 'generic'));
    // Localized per kind — the raw statusText is an English internal
    // string ("Server Error", "Page not found") that has no place on a
    // Greek storefront; debug mode still surfaces it in the card below.
    const heading = computed(() => t(`${kind()}.title`));
    const lead = computed(() => t(`${kind()}.lead`));
    const pageTitle = computed(() => t('page_title', { code: status() }));
    useSeoMeta({
      title: () => pageTitle(),
      ogImage: () => ogImageUrl(),
      ogImageAlt: () => heading(),
    });
    useHead({
      title: () => pageTitle(),
    });
    /** "404" as three glyphs, so the middle one can take the accent. */
    const digits = computed(() => String(status()).split(''));
    /** What came with the error, as text: an object as its JSON. */
    const debugData = computed(() => {
      const data = this.error()?.data;
      return typeof data === 'string' ? data : JSON.stringify(data, null, 2);
    });
    const term = signal('');
    useKeepTypedBeforeHydration(reactiveState({ term }));
    const search = async () => {
      const query = term().trim();
      if (!query) return;
      await clearError({ redirect: localePath({ name: 'search', query: { query } }) });
    };
    const goTo = (name: 'products' | 'contact') => clearError({ redirect: localePath(name) });
    // The store's sections around it, for an address that is not there: any other
    // error is this file, the store's header and footer alone, whatever the store or
    // its server can answer. In the browser the page does not wait for them.
    const nuxtApp = useApp();
    const { page, sections } =
      this.error()?.status === 404
        ? await useBuilderSections('not-found', { hold: isServer || nuxtApp.isHydrating === true })
        : { page: signal(null), sections: signal([]) };
    return {
      t,
      mobileNav,
      mobileBottomNavEnabled,
      showDebug,
      status,
      kind,
      heading,
      lead,
      digits,
      debugData,
      term,
      search,
      goTo,
      page,
      sections,
    };
  });
}
