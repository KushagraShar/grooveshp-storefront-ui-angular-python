import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { useRuntimeConfig, useSiteConfig } from '@core/runtime-config';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { sectionsProvideHeading } from '@shared/page-sections';
import { WebsidePageSectionsShell } from '@app/components/variants/webside/page/sections-shell';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useTenantStore } from '@app/stores/tenant';

@Component({
  selector: 'app-webside-storefront-home',
  imports: [UiSlot, WebsidePageSectionsShell, WebsidePageTitle],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './home.html',
})
export class WebsideStorefrontHome {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly sectionsProvideHeading = sectionsProvideHeading;

  protected readonly state = asyncSetup(async (scope) => {
    const config = useRuntimeConfig();
    const siteConfig = useSiteConfig();
    const tenantStore = useTenantStore();
    const appTitle = computed(() => tenantStore.storeName() || (config.public.appTitle as string));
    // Per-tenant homepage composition: the store's published `home` page drives
    // which sections render in which order. A new store gets the platform's
    // default home as its first release, so there is no code-level layout here.
    const { sections, heading } = await useBuilderPage('home');
    // The page's h1: the heading the store wrote for its homepage, or its name.
    const pageHeading = computed(() => heading() || appTitle());
    scope(() =>
      useHead({
        titleTemplate: '%s',
      }),
    );
    scope(() =>
      useSeoMeta({
        titleTemplate: '%s',
        title: () => appTitle(),
        description: () => siteConfig.description,
        ogTitle: () => appTitle(),
        ogDescription: () => siteConfig.description,
        // og:url deliberately NOT set here — setupPageHeader already emits
        // the tenant-aware `${siteConfig.url}${route.path}`; overriding it
        // with the env-frozen platform baseUrl made every tenant's homepage
        // unfurl as tenant #1's site.
        ogType: 'website',
      }),
    );
    return { sections, pageHeading };
  });
}
