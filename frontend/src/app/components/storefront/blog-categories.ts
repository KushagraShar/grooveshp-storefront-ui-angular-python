import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { BlogCategoriesList } from '@app/components/blog/categories/list';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { StorefrontAnchoredPage } from './anchored-page';
import { MESSAGES } from './blog-categories.i18n';

@Component({
  selector: 'app-storefront-blog-categories',
  imports: [BlogCategoriesList, PageBreadcrumb, PageTrail, StorefrontAnchoredPage, UiContainer, UiPrimitive, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-categories.html',
})
export class StorefrontBlogCategories {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Storefront/BlogCategories', MESSAGES);
    const breadcrumb = computed(() => [{ label: t('breadcrumb.blog'), to: '/blog' }, { label: t('title') }]);
    useHead({
      // seo.title, not title: `title` is also the page's h1 (see /blog).
      title: t('seo.title'),
    });
    // Without one this page fell back to the site-wide description, which is
    // the same 62 characters on every static page.
    useSeoMeta({
      description: () => t('seo.description'),
      ogDescription: () => t('seo.description'),
    });
    const { page, sections } = await useBuilderPage('blog-categories');
    return { t, breadcrumb, page, sections };
  });
}
