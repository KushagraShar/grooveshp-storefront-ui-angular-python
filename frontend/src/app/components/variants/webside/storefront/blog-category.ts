import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { defineBreadcrumb, useSchemaOrg } from '@core/schema-org';
import { trustedHtml } from '@core/trusted-html';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { PageTrail } from '@app/components/page/trail';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsideBlogPostCardDesktop } from '@app/components/variants/webside/blog/post/card/desktop';
import { WebsideBlogPostCardMobile } from '@app/components/variants/webside/blog/post/card/mobile';
import { WebsideBlogPostCardSkeleton } from '@app/components/variants/webside/blog/post/card/skeleton';
import { WebsideOrdering } from '@app/components/variants/webside/ordering';
import { WebsidePagination } from '@app/components/variants/webside/pagination/pagination';
import { useBlogCategoryPage } from '@app/composables/use-blog-category-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './blog-category.i18n';

// Webside's drawing of the category page; the category, its posts, the
@Component({
  selector: 'app-webside-storefront-blog-category',
  imports: [
    PageTrail,
    StorefrontAnchoredPage,
    UiBreadcrumb,
    UiContainer,
    UiDynamic,
    UiSlot,
    WebsideBlogPostCardSkeleton,
    WebsideOrdering,
    WebsidePagination,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-category.html',
})
export class WebsideStorefrontBlogCategory {
  /** The category drawn: the one the route names, or the one a builder preview draws the page on. */
  readonly categoryId = input.required<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedHtml = trustedHtml;
  protected readonly String = String;
  protected readonly countTo = countTo;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/BlogCategory', MESSAGES);
    const route = useRoute();
    const { isMobileOrTablet } = useDevice();
    const localePath = useLocalePath();
    const BlogPostCard = computed(() => (isMobileOrTablet() ? WebsideBlogPostCardMobile : WebsideBlogPostCardDesktop));
    // The store's sections are read beside the category, never with its id: one
    // answer serves every category.
    const [
      {
        canonicalUrl,
        categoryStatus,
        posts,
        postStatus,
        categoryTitle,
        categoryIntro,
        categoryFooter,
        totalPosts,
        pagination,
        ordering,
        orderingOptions,
        paginationType,
      },
      { page, sections },
    ] = await Promise.all([
      useBlogCategoryPage({ categoryId: this.categoryId(), documentTitle: (name) => t('page.title', { name }) }),
      useBuilderSections('blog-category'),
    ]);
    const items = computed(() => [
      {
        to: localePath('index'),
        label: t('breadcrumb.items.index.label'),
        icon: t('breadcrumb.items.index.icon'),
      },
      {
        to: localePath('blog-categories'),
        label: t('breadcrumb.items.blog.categories.label'),
      },
      {
        to: localePath({ path: route.fullPath }),
        label: categoryTitle() || '',
        current: true,
      },
    ]);
    // Where the page stands, for search engines: said whether the store shows the trail or not.
    scope(() =>
      useSchemaOrg([
        defineBreadcrumb(
          computed(() => ({
            itemListElement: items().map((crumb, index) => ({
              name: crumb.label,
              item: index === items().length - 1 ? canonicalUrl() : crumb.to,
            })),
          })),
        ),
      ]),
    );
    return {
      BlogPostCard,
      categoryStatus,
      posts,
      postStatus,
      categoryTitle,
      categoryIntro,
      categoryFooter,
      totalPosts,
      pagination,
      ordering,
      orderingOptions,
      paginationType,
      page,
      sections,
      items,
    };
  });
}
