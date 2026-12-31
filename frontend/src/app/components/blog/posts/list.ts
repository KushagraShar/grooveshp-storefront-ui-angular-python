import { Component, input } from '@angular/core';
import { countTo } from '@core/collections';
import { asyncSetup } from '@core/lifecycle';
import { UiTransition } from '@core/transition';
import { UiButton } from '@ui/button/button';
import { orDefault } from '@ui/core/theme';
import { UiEmpty } from '@ui/empty/empty';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { PaginationCursorStateEnum, PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import { BlogFeaturedPost } from '@app/components/blog/featured-post';
import { BlogPostCard } from '@app/components/blog/post/card';
import { Pagination } from '@app/components/pagination/pagination';
import { useBlogListing } from '@app/composables/use-blog-listing';
import { useBlogPostGrid } from '@app/composables/use-blog-post-grid';
import { useLikedBlogPosts } from '@app/composables/use-liked-blog-posts';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './list.i18n';

@Component({
  selector: 'app-blog-posts-list',
  imports: [BlogFeaturedPost, BlogPostCard, Pagination, UiButton, UiEmpty, UiSkeleton, UiTransition],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class BlogPostsList {
  readonly paginationType = input<PaginationType, PaginationType | undefined>(PaginationTypeEnum.PAGE_NUMBER, {
    transform: orDefault<PaginationType>(PaginationTypeEnum.PAGE_NUMBER),
  });
  readonly showOrdering = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly pageSize = input<number, number | undefined>(10, { transform: orDefault<number>(10) });
  readonly paginationStrategy = input<'button' | 'scroll', 'button' | 'scroll' | undefined>('scroll', {
    transform: orDefault<'button' | 'scroll'>('scroll'),
  });

  // When this list is the primary above-the-fold content (the /blog
  // page) the first card's image is the LCP, so it's eager-loaded,
  // fetchpriority=high and <link rel=preload>. When the list is
  // rendered below the fold (e.g. the homepage rail under the hero
  // banner) those hints steal bandwidth from the real LCP — pass
  // false there so every card lazy-loads at default priority.
  readonly eagerFirstImages = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  protected readonly countTo = countTo;
  protected readonly PaginationTypeEnum = PaginationTypeEnum;
  protected readonly PaginationCursorStateEnum = PaginationCursorStateEnum;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Blog/Posts/List', MESSAGES);
    const { posts, status, pagination, categoryNames, pills, allPill, unfilteredTo, isFiltered, isFirstPage } =
      await useBlogListing({ paginationType: this.paginationType, pageSize: this.pageSize });
    scope(() => useLikedBlogPosts(() => posts()?.results?.map((post) => post.id) ?? []));
    const { allPosts, showResults, featuredPost, gridPosts, imgLoading, imgFetchPriority, shouldPreload } = scope(() =>
      useBlogPostGrid({
        posts,
        status,
        paginationType: this.paginationType,
        isFirstPage,
        isFiltered,
        eagerFirstImages: () => this.eagerFirstImages(),
      }),
    );
    return {
      t,
      status,
      pagination,
      categoryNames,
      pills,
      allPill,
      unfilteredTo,
      isFiltered,
      allPosts,
      showResults,
      featuredPost,
      gridPosts,
      imgLoading,
      imgFetchPriority,
      shouldPreload,
    };
  });
}
