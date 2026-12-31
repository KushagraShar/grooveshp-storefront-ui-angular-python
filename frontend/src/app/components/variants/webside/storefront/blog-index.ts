import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { useHead, useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { sectionsProvideHeading } from '@shared/page-sections';
import { PageTrail } from '@app/components/page/trail';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsideBlogPostsList } from '@app/components/variants/webside/blog/posts/list';
import { WebsideBlogTagsList } from '@app/components/variants/webside/blog/tags/list';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './blog-index.i18n';

@Component({
  selector: 'app-webside-storefront-blog-index',
  imports: [
    PageTrail,
    StorefrontAnchoredPage,
    UiBreadcrumb,
    UiContainer,
    UiSlot,
    WebsideBlogPostsList,
    WebsideBlogTagsList,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-index.html',
})
export class WebsideStorefrontBlogIndex {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly sectionsProvideHeading = sectionsProvideHeading;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/BlogIndex', MESSAGES);
    const localePath = useLocalePath();
    const items = computed(() => [
      {
        to: localePath('index'),
        label: t('breadcrumb.items.index.label'),
        icon: t('breadcrumb.items.index.icon'),
      },
      {
        to: localePath('blog'),
        label: t('breadcrumb.items.blog.label'),
        current: true,
      },
    ]);
    useSeoMeta({
      description: t('description'),
      ogDescription: t('description'),
    });
    useHead({
      // seo.title, not title: `title` is also the page's h1, where the bare
      // word reads correctly. Only the document title needs the qualifier.
      title: t('seo.title'),
    });
    const { page, sections } = await useBuilderPage('blog');
    return { t, items, page, sections };
  });
}
