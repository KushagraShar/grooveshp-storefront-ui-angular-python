import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { defineBreadcrumb, useSchemaOrg } from '@core/schema-org';
import { trustedHtml } from '@core/trusted-html';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiEmpty } from '@ui/empty/empty';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { BlogPostCard } from '@app/components/blog/post/card';
import { Ordering } from '@app/components/ordering';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { Pagination } from '@app/components/pagination/pagination';
import { useBlogCategoryPage } from '@app/composables/use-blog-category-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { pathLocation } from '@app/utils/route';
import { StorefrontAnchoredPage } from './anchored-page';
import { MESSAGES } from './blog-category.i18n';

// The category page's drawing; the category, its posts, the head, the
@Component({
  selector: 'app-storefront-blog-category',
  imports: [
    BlogPostCard,
    Ordering,
    PageBreadcrumb,
    PageTrail,
    Pagination,
    StorefrontAnchoredPage,
    UiContainer,
    UiEmpty,
    UiSkeleton,
    UiSlot,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-category.html',
})
export class StorefrontBlogCategory {
  /** The category drawn: the one the route names, or the one a builder preview draws the page on. */
  readonly categoryId = input.required<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly String = String;
  protected readonly trustedHtml = trustedHtml;
  protected readonly countTo = countTo;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/BlogCategory', MESSAGES);
    const localePath = useLocalePath();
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
    const breadcrumb = computed(() => [
      { label: t('breadcrumb.items.blog.label'), to: '/blog' },
      { label: t('breadcrumb.items.blog.categories.label'), to: '/blog/categories' },
      { label: categoryTitle() || '' },
    ]);
    // Where the page stands, for search engines, Home first as PageBreadcrumb draws it: said whether the store shows the trail or not.
    scope(() =>
      useSchemaOrg([
        defineBreadcrumb(
          computed(() => ({
            itemListElement: [
              { name: t('breadcrumb.items.index.label'), item: localePath('index') },
              ...breadcrumb().map((crumb) => ({
                name: crumb.label,
                item: crumb.to ? localePath(pathLocation(crumb.to)) : canonicalUrl(),
              })),
            ],
          })),
        ),
      ]),
    );
    return {
      t,
      localePath,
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
      breadcrumb,
    };
  });
}
