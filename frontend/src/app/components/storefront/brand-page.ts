import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { useSeoMeta } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { isClient } from '@core/platform';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import type { ClassValue } from '@ui/core/tv';
import { sectionsProvideHeading } from '@shared/page-sections';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { preloadComponent } from '@app/utils/async-component';
import { missingPageError } from '@app/utils/page-error';
import { resolveChrome } from '@app/utils/variant-registry';
import { MESSAGES } from './brand-page.i18n';

/**
 * A brand page: a route whose whole body is its published builder page
 * (`about`, `vision`).
 *
 * One component for both routes, because they differ only in the
 * page type they ask for, and for every design, whose frame
 * (`page_frame`) draws the trail, the title and the sections. A store that
 * has not built one gets a 404, not an empty page.
 */
@Component({
  selector: 'app-storefront-brand-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './brand-page.html',
})
export class StorefrontBrandPage {
  readonly pageType = input.required<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async (scope) => {
    const { t, te } = useStoreI18n('components/Storefront/BrandPage', MESSAGES);
    const tenantStore = useTenantStore();
    const frame = computed(() => resolveChrome('page_frame', tenantStore.schemaName()));
    // On a navigation in the browser the frame's file is asked for together with the page's sections, not after them.
    if (isClient) preloadComponent(frame());
    const { page, sections, seoTitle, error } = await useBuilderPage(this.pageType());
    /**
     * The page's own heading and document title: the operator's `seoTitle`
     * when they set one, else a translated title for the page type. The
     * `<h1>` is stood down when a section already provides the page heading,
     * the same rule the contact page uses — two `<h1>`s is its own defect.
     */
    const fallbackKey = computed(() => `page.${this.pageType()}`);
    const pageTitle = computed(() => seoTitle() || (te(fallbackKey()) ? t(fallbackKey()) : ''));
    const showTitle = computed(() => Boolean(pageTitle()) && !sectionsProvideHeading(sections()));
    scope(() =>
      useSeoMeta({
        title: () => pageTitle() || undefined,
      }),
    );
    // A page that is not published must fail LOUDLY. Rendering an
    // empty <main> with HTTP 200 is a soft-404: Google keeps it indexed, and
    // the footer of any tenant that links here would advertise a blank page.
    // Same normalization as the custom [slug] page — a backend outage is
    // 503, a genuinely absent page is 404.
    if (error() || !page()) {
      throw missingPageError(t, error());
    }
    return { frame, sections, pageTitle, showTitle };
  });
}
