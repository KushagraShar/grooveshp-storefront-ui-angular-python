import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { trustedHtml } from '@core/trusted-html';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiBadge } from '@ui/badge/badge';
import { UiBreadcrumb } from '@ui/breadcrumb/breadcrumb';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { PageTrail } from '@app/components/page/trail';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsideBlogPostCardDesktop } from '@app/components/variants/webside/blog/post/card/desktop';
import { WebsideBlogPostCardMobile } from '@app/components/variants/webside/blog/post/card/mobile';
import { WebsideBlogPostCardSkeleton } from '@app/components/variants/webside/blog/post/card/skeleton';
import { WebsideEmptyState } from '@app/components/variants/webside/empty/state';
import { WebsideOrdering } from '@app/components/variants/webside/ordering';
import { WebsidePagination } from '@app/components/variants/webside/pagination/pagination';
import { useBlogAuthorPage } from '@app/composables/use-blog-author-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './blog-author.i18n';

// Webside's drawing of the author page; the author, their posts and the
@Component({
  selector: 'app-webside-storefront-blog-author',
  imports: [
    PageTrail,
    StorefrontAnchoredPage,
    UiAvatar,
    UiBadge,
    UiBreadcrumb,
    UiButton,
    UiContainer,
    UiDynamic,
    UiIcon,
    UiSlot,
    WebsideBlogPostCardSkeleton,
    WebsideEmptyState,
    WebsideOrdering,
    WebsidePagination,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-author.html',
})
export class WebsideStorefrontBlogAuthor {
  /** The author drawn: the one the route names, or the one a builder preview draws the page on. */
  readonly authorId = input.required<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedHtml = trustedHtml;
  protected readonly String = String;
  protected readonly countTo = countTo;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/BlogAuthor', MESSAGES);
    const route = useRoute();
    const { isMobileOrTablet } = useDevice();
    const localePath = useLocalePath();
    const BlogPostCard = computed(() => (isMobileOrTablet() ? WebsideBlogPostCardMobile : WebsideBlogPostCardDesktop));
    // The store's sections are read beside the author, never with their id: one
    // answer serves every author.
    const [
      {
        author,
        posts,
        postStatus,
        authorName,
        authorBioHtml,
        totalPosts,
        totalLikes,
        avatarSrc,
        pagination,
        ordering,
        orderingOptions,
        paginationType,
      },
      { page, sections },
    ] = await Promise.all([
      useBlogAuthorPage({ authorId: this.authorId(), documentTitle: (name) => t('page.title', { name }) }),
      useBuilderSections('blog-author'),
    ]);
    const authorInitials = computed(() => {
      const user = author()?.user;
      if (!user) return '';
      return `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase();
    });
    const items = computed(() => [
      {
        to: localePath('index'),
        label: t('breadcrumb.items.index.label'),
        icon: t('breadcrumb.items.index.icon'),
      },
      {
        to: localePath('blog'),
        label: t('breadcrumb.items.blog.label'),
      },
      {
        to: localePath({ path: route.fullPath }),
        label: authorName() || '',
        current: true,
      },
    ]);
    return {
      t,
      BlogPostCard,
      author,
      posts,
      postStatus,
      authorName,
      authorBioHtml,
      totalPosts,
      totalLikes,
      avatarSrc,
      pagination,
      ordering,
      orderingOptions,
      paginationType,
      page,
      sections,
      authorInitials,
      items,
    };
  });
}
