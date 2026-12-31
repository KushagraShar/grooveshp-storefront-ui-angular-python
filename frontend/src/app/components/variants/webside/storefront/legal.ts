import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useRequestURL } from '@core/request';
import { useRuntimeConfig } from '@core/runtime-config';
import { trustedHtml } from '@core/trusted-html';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiPageHeader } from '@ui/page-header/page-header';
import type { LegalRouteName } from '@shared/utils/legal-pages';
import { PageTrail } from '@app/components/page/trail';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsideLegalToc } from '@app/components/variants/webside/legal-toc';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useLegalPage } from '@app/composables/use-legal-page';
import { useShopDate } from '@app/composables/use-shop-date';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { missingPageError } from '@app/utils/page-error';
import { MESSAGES } from './legal.i18n';

/**
 * The body of the four legal routes (terms, privacy, cookies, returns).
 *
 * One component, because the four pages differed only in the route
 * they named: the document comes from the tenant's own ContentPage via
 * `useLegalPage`, which resolves the slug through LEGAL_ROUTE_SLUGS so
 * a route cannot pair itself with the wrong document.
 */
@Component({
  selector: 'app-webside-storefront-legal',
  imports: [
    PageTrail,
    StorefrontAnchoredPage,
    UiAlert,
    UiBadge,
    UiBreadcrumb,
    UiContainer,
    UiPageHeader,
    UiSlot,
    WebsideLegalToc,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './legal.html',
})
export class WebsideStorefrontLegal {
  readonly route = input.required<LegalRouteName>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedHtml = trustedHtml;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Legal', MESSAGES);
    const { formatDate } = useShopDate();
    const localePath = useLocalePath();
    const runtimeConfig = useRuntimeConfig();
    const tenantStore = useTenantStore();
    const siteHost = computed(() => {
      if (tenantStore.primaryDomain()) return tenantStore.primaryDomain();
      try {
        return new URL(runtimeConfig.public.baseUrl).host;
      } catch {
        return useRequestURL().host;
      }
    });
    // The document is the tenant's own ContentPage — see useLegalPage for
    // why this page carries no platform text as a fallback.
    const [
      {
        title,
        seoDescription,
        body,
        tocLinks,
        updatedAt,
        hasDocument,
        error,
        documentLocale,
        isFallback,
        fallbackLanguageName,
      },
      { page, sections },
    ] = await Promise.all([useLegalPage(this.route()), useBuilderSections('content-page')]);
    // Same normalization as the section pages: a backend outage is a 503,
    // a genuinely absent document is a 404. Rendering an empty <main> with
    // HTTP 200 would be a soft-404 that Google keeps indexed, on a page the
    // footer links from every other page of the store.
    if (error() || !hasDocument()) {
      throw missingPageError(t, error());
    }
    const lastUpdated = computed(() =>
      updatedAt() ? formatDate(updatedAt()!, { day: 'numeric', month: 'long', year: 'numeric' }) : '',
    );
    const items = computed(() => [
      {
        to: localePath('index'),
        label: t('breadcrumb.items.index.label'),
        icon: t('breadcrumb.items.index.icon'),
      },
      {
        to: localePath(this.route()),
        label: t(`breadcrumb.items.${this.route()}.label`),
        icon: t(`breadcrumb.items.${this.route()}.icon`),
        current: true,
      },
    ]);
    const description = computed(() => t(`legal.${this.route()}.description`, { siteHost: siteHost() }));
    scope(() =>
      useSeoMeta({
        title: () => title(),
        description: () => seoDescription() || description(),
      }),
    );
    scope(() =>
      useHead({
        title: () => title(),
      }),
    );
    return {
      t,
      title,
      body,
      tocLinks,
      documentLocale,
      isFallback,
      fallbackLanguageName,
      page,
      sections,
      lastUpdated,
      items,
      description,
    };
  });
}
