import { computed, signal } from '@angular/core';
import { useState } from '@core/app-context';
import { toValue, watch } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import type { BlogPost } from '@shared/openapi/types.gen';
import { PaginationCursorStateEnum, PaginationTypeEnum } from '@shared/types/enum/index';
import type { CursorState, PaginationType } from '@shared/types/pagination';

/**
 * What a list of blog posts does with the page `useBlogListing` fetched:
 * the posts on screen (a page replaces the last one; in cursor mode each
 * page is appended), whether there is anything to show, the featured post
 * that opens the unfiltered first page, and how the first cards load their
 * images.
 *
 * Shared by every drawing of the list (`components/blog/posts/list.ts` and the
 * tenants' own). Call it from a component's setup, after `useBlogListing`.
 */
export function useBlogPostGrid(options: {
  posts: MaybeSignal<{ results?: BlogPost[] } | null | undefined>;
  status: MaybeSignal<string>;
  paginationType: MaybeSignal<PaginationType>;
  isFirstPage: MaybeSignal<boolean>;
  isFiltered: MaybeSignal<boolean>;
  /**
   * The list is the page's above-the-fold content (the /blog page): its
   * first card's image is the LCP, so it is eager-loaded and preloaded.
   * Below the fold those hints steal bandwidth from the real LCP.
   */
  eagerFirstImages: MaybeSignal<boolean>;
}) {
  const cursorState = useState<CursorState>('cursor-state');

  const paginationType = computed(() => toValue(options.paginationType));
  const allPosts = signal<BlogPost[]>([]);

  const showResults = computed(() => {
    if (paginationType() === PaginationTypeEnum.CURSOR) {
      return allPosts().length;
    }
    return toValue(options.status) !== 'pending' && allPosts().length;
  });

  // The featured post opens the unfiltered first page, as the board does;
  // it is one of the page's own posts, so it costs no request.
  const featuredPost = computed(() =>
    toValue(options.isFirstPage) && !toValue(options.isFiltered) && paginationType() !== PaginationTypeEnum.CURSOR
      ? allPosts().find((post) => post.featured)
      : undefined,
  );
  const gridPosts = computed(() =>
    featuredPost() ? allPosts().filter((post) => post.id !== featuredPost()!.id) : allPosts(),
  );

  const imgLoading = (index: number) => {
    if (toValue(options.eagerFirstImages) && index < 3) {
      return 'eager';
    }
    return 'lazy';
  };

  const imgFetchPriority = (index: number) => {
    if (toValue(options.eagerFirstImages) && index === 0) {
      return 'high';
    }
    return 'auto';
  };

  const shouldPreload = (index: number) => {
    return toValue(options.eagerFirstImages) && index === 0;
  };

  watch(
    paginationType,
    (newType, oldType) => {
      if (oldType !== newType) {
        allPosts.set([]);

        if (oldType === PaginationTypeEnum.CURSOR) {
          cursorState()[PaginationCursorStateEnum.BLOG_POSTS] = '';
        }
      }
    },
    { immediate: false },
  );

  watch(
    () => toValue(options.posts)?.results,
    (newResults) => {
      if (!newResults) return;

      if (paginationType() === PaginationTypeEnum.CURSOR) {
        // Cursor mode appends: an empty page adds nothing.
        if (!newResults.length) return;
        const postsMap = new Map(allPosts().map((post) => [post.id, post]));
        newResults.forEach((newPost) => postsMap.set(newPost.id, newPost));
        allPosts.set(
          [...postsMap.values()].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
        );
      } else {
        // A page replaces the last one — an empty answer included, or a
        // search that finds nothing would keep showing the previous posts.
        allPosts.set(newResults.toSorted((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      }
    },
    { immediate: true },
  );

  return {
    allPosts,
    showResults,
    featuredPost,
    gridPosts,
    imgLoading,
    imgFetchPriority,
    shouldPreload,
  };
}
