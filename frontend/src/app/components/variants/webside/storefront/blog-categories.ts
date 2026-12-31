import { Component, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { sectionsProvideHeading } from '@shared/page-sections';
import { PageTrail } from '@app/components/page/trail';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsideBlogCategoriesList } from '@app/components/variants/webside/blog/categories/list';
import { WebsidePageBreadcrumb } from '@app/components/variants/webside/page/breadcrumb';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './blog-categories.i18n';

@Component({
  selector: 'app-webside-storefront-blog-categories',
  imports: [
    PageTrail,
    StorefrontAnchoredPage,
    UiContainer,
    UiSlot,
    WebsideBlogCategoriesList,
    WebsidePageBreadcrumb,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-categories.html',
})
export class WebsideStorefrontBlogCategories {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly sectionsProvideHeading = sectionsProvideHeading;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/BlogCategories', MESSAGES);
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
    return { t, page, sections };
  });
}
