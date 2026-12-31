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
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { BlogPostCard } from '@app/components/blog/post/card';
import { EmptyState } from '@app/components/empty/state';
import { Ordering } from '@app/components/ordering';
import { PageTrail } from '@app/components/page/trail';
import { Pagination } from '@app/components/pagination/pagination';
import { useBlogAuthorPage } from '@app/composables/use-blog-author-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { StorefrontAnchoredPage } from './anchored-page';
import { MESSAGES } from './blog-author.i18n';

// Initials on the accent's soft tint, as the board draws the author.
const AVATAR_UI = { root: 'bg-(--ui-secondary-soft)', fallback: 'font-display font-bold text-accent' };

// The author page's drawing; the author, their posts and the head are
@Component({
  selector: 'app-storefront-blog-author',
  imports: [
    BlogPostCard,
    EmptyState,
    Ordering,
    PageTrail,
    Pagination,
    StorefrontAnchoredPage,
    UiAvatar,
    UiBadge,
    UiBreadcrumb,
    UiButton,
    UiContainer,
    UiIcon,
    UiSkeleton,
    UiSlot,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  styleUrl: './blog-author.css',
  templateUrl: './blog-author.html',
})
export class StorefrontBlogAuthor {
  /** The author drawn: the one the route names, or the one a builder preview draws the page on. */
  readonly authorId = input.required<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly trustedHtml = trustedHtml;
  protected readonly String = String;
  protected readonly countTo = countTo;
  protected readonly AVATAR_UI = AVATAR_UI;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Storefront/BlogAuthor', MESSAGES);
    const route = useRoute();
    const localePath = useLocalePath();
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
    // The heading names the author by first name, as the board does; an
    // author without one falls back to the full name.
    const firstName = computed(() => author()?.user?.firstName || authorName());
    const items = computed(() => [
      {
        to: localePath('index'),
        label: t('breadcrumb.items.index.label'),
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
      firstName,
      items,
    };
  });
}
