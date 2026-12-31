import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input } from '@angular/core';
import { countTo } from '@core/collections';
import { asyncSetup } from '@core/lifecycle';
import { UiTransition } from '@core/transition';
import { UiDynamic } from '@ui/core/dynamic';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { UiEmpty } from '@ui/empty/empty';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { PaginationCursorStateEnum, PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import { WebsideBlogPostCardDesktop } from '@app/components/variants/webside/blog/post/card/desktop';
import { WebsideBlogPostCardMobile } from '@app/components/variants/webside/blog/post/card/mobile';
import { WebsideBlogPostCardSkeleton } from '@app/components/variants/webside/blog/post/card/skeleton';
import { WebsidePagination } from '@app/components/variants/webside/pagination/pagination';
import { useBlogListing } from '@app/composables/use-blog-listing';
import { useBlogPostGrid } from '@app/composables/use-blog-post-grid';
import { useDevice } from '@app/composables/use-device';
import { useLikedBlogPosts } from '@app/composables/use-liked-blog-posts';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './list.i18n';

@Component({
  selector: 'app-webside-blog-posts-list',
  imports: [
    NgTemplateOutlet,
    UiDynamic,
    UiEmpty,
    UiSkeleton,
    UiTransition,
    WebsideBlogPostCardSkeleton,
    WebsidePagination,
  ],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class WebsideBlogPostsList {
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

  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly PaginationCursorStateEnum = PaginationCursorStateEnum;
  protected readonly PaginationTypeEnum = PaginationTypeEnum;
  protected readonly countTo = countTo;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Blog/Posts/List', MESSAGES);
    const { isMobileOrTablet } = useDevice();
    // Webside's list shows no category names or filter pills, so it asks for
    // no categories.
    const { posts, status, pagination, isFirstPage, isFiltered } = await useBlogListing({
      paginationType: this.paginationType,
      pageSize: this.pageSize,
      categories: false,
    });
    scope(() => useLikedBlogPosts(() => posts()?.results?.map((post) => post.id) ?? []));
    const { allPosts, showResults, imgLoading, imgFetchPriority, shouldPreload } = scope(() =>
      useBlogPostGrid({
        posts,
        status,
        paginationType: this.paginationType,
        isFirstPage,
        isFiltered,
        eagerFirstImages: () => this.eagerFirstImages(),
      }),
    );
    const BlogPostCard = computed(() => (isMobileOrTablet() ? WebsideBlogPostCardMobile : WebsideBlogPostCardDesktop));
    return { t, status, pagination, allPosts, showResults, imgLoading, imgFetchPriority, shouldPreload, BlogPostCard };
  });
}
