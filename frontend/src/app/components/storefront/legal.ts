import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { useRequestURL } from '@core/request';
import { useRuntimeConfig } from '@core/runtime-config';
import { trustedHtml } from '@core/trusted-html';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import type { LegalRouteName } from '@shared/utils/legal-pages';
import { LegalToc } from '@app/components/legal-toc';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useLegalPage } from '@app/composables/use-legal-page';
import { useShopDate } from '@app/composables/use-shop-date';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { missingPageError } from '@app/utils/page-error';
import { StorefrontAnchoredPage } from './anchored-page';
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
  selector: 'app-storefront-legal',
  imports: [LegalToc, PageBreadcrumb, PageTrail, StorefrontAnchoredPage, UiAlert, UiBadge, UiContainer, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  styleUrl: './legal.css',
  templateUrl: './legal.html',
})
export class StorefrontLegal {
  readonly route = input.required<LegalRouteName>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedHtml = trustedHtml;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/Legal', MESSAGES);
    const { formatDate } = useShopDate();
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
    const breadcrumb = computed(() => [{ label: t(`breadcrumb.items.${this.route()}.label`) }]);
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
      breadcrumb,
      description,
    };
  });
}
