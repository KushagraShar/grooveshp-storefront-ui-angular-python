import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import * as z from 'zod';
import { useState } from '@core/app-context';
import { useI18n } from '@core/i18n';
import { nextRender, onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { watch } from '@core/reactivity';
import { useRequestHeaders } from '@core/request';
import { useRoute } from '@core/routing/router';
import { useToast } from '@ui/toast/use-toast';
import { BLOG_POST_COMMENTS_ID } from '@shared/constants/index';
import type { BlogComment, PaginatedBlogCommentList } from '@shared/openapi/types.gen';
import { PaginationCursorStateEnum } from '@shared/types/enum/index';
import type { CursorState, PaginationType } from '@shared/types/pagination';
import { useUserStore } from '@app/stores/user';
import type { DynamicFormSchema } from '@app/types/form';
import { $api } from '@app/utils/api';
import { useApi } from './use-api';
import { useApiError } from './use-api-error';
import { usePagination } from './use-pagination';
import { useSessionAfterHydration } from './use-session-after-hydration';
import { useStoreFeature } from './use-store-feature';

/**
 * A post's comment section, apart from its drawing: the first page of
 * approved top-level comments (none asked for when the store has comments
 * off), the next pages on demand, their like state, and the add-a-comment
 * form. Shared by every drawing of the section (`Blog/Post/Comments` and
 * the tenants' own); each passes its own `t`, so the words stay in its own
 * messages.
 *
 * The list is derived from the request's data, never copied by a watcher: a
 * server render runs no watcher after the request resolves, so a copy left
 * the article's HTML with the empty state in place of its comments.
 *
 * Everything that belongs to the component (watchers, `onMounted`, the
 * request) is registered before the one `await`, at the end: after an
 * await a composable has no component instance.
 */
export async function useBlogPostComments(options: {
  blogPostId: Signal<string>;
  paginationType: Signal<PaginationType>;
  pageSize: Signal<number>;
  t: ReturnType<typeof useI18n>['t'];
  onReplyAdd: (comment: BlogComment) => void;
}) {
  const { blogPostId, paginationType, pageSize, t } = options;

  // One gate here covers the whole comments surface under every post, and
  // the request below: a store without comments is not asked for any.
  const blogCommentsEnabled = useStoreFeature('blogComments');

  const { locale } = useI18n();
  const toast = useToast();
  const { notify } = useApiError();
  const route = useRoute();
  // Guest until mounted: the page is cached and sent anonymously, and this
  // section hydrates lazily, after the session has arrived.
  const { loggedIn, user } = useSessionAfterHydration();
  const { loadLikedComments } = useUserStore();
  const cursorState = useState<CursorState>('cursor-state');

  const cursor = computed(() => cursorState()[PaginationCursorStateEnum.BLOG_POST_COMMENTS]);

  const isOpen = signal(false);
  // The comments of the pages the request has left behind (a next page read,
  // a refetch): the list is every page seen, the current one included, and
  // the current one is the request's own data, so a server render has it.
  const earlierComments = signal<BlogComment[]>([]);
  const isLoadingMore = signal(false);

  const request = useApi(`/api/blog/posts/${blogPostId()}/comments`, {
    key: `comments${blogPostId()}`,
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      cursor: cursor,
      parent_Isnull: true,
      paginationType: paginationType,
      pageSize: pageSize,
      languageCode: locale,
      approved: true,
    },
    // Off, the comments are gone: none fetched, so none reach the page
    // payload behind the hidden section (Django answers 404 too). Not
    // `immediate`, which skips only the first fetch: a change to the
    // query's refs (the locale, the cursor) still refetched.
    enabled: blogCommentsEnabled,
  });
  const { data: comments, status, refresh } = request;

  const pagination = computed(() => {
    if (!comments()?.count) return;
    return usePagination<BlogComment>(comments()!);
  });

  /** Every comment seen, once each (the newest read of one wins), newest first. */
  const allComments = computed(() => {
    const byId = new Map<number, BlogComment>();
    for (const comment of [...(comments()?.results ?? []), ...earlierComments()]) {
      if (!byId.has(comment.id)) byId.set(comment.id, comment);
    }
    return [...byId.values()].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  });

  const isLoading = computed(() => status() === 'pending');
  const hasComments = computed(() => allComments().length > 0);
  const showCommentsList = computed(() => !isLoading() && hasComments());
  const showEmptyState = computed(() => !isLoading() && !hasComments());

  const hasNextPage = computed(() => {
    return comments()?.links?.next && !isLoading();
  });

  const showLoadMoreButton = computed(() => {
    return hasNextPage() && hasComments();
  });

  const loadMoreComments = async () => {
    if (!hasNextPage() || isLoadingMore()) return;

    const nextUrl = comments()?.links?.next;
    if (!nextUrl) return;

    isLoadingMore.set(true);

    try {
      // `nextUrl` is an absolute Django URL (DRF's build_absolute_uri()) — only
      // its pagination query params are reusable; the request itself must go
      // through our `/api` proxy route, never straight to Django.
      const query = Object.fromEntries(new URL(nextUrl).searchParams);
      const response = await $api<PaginatedBlogCommentList>(`/api/blog/posts/${blogPostId()}/comments`, { query });

      if (response?.results?.length) {
        // The page that was current is kept by the `comments` watcher, and
        // the `commentIds` watcher loads this page's like state.
        comments.set(response);
      }
    } catch (error) {
      log.error({ action: 'comments:loadMore', error });
      notify('blog-comments:load', error, { title: t('load.error') });
    } finally {
      isLoadingMore.set(false);
    }
  };

  const commentIds = computed(() => {
    if (!comments()) return [];
    return comments()?.results?.map((comment) => comment.id) || [];
  });

  // Load the like state of every page of comments as it arrives — the first
  // one, a loaded next page, a refetch — and when the session arrives after
  // setup on a cached page (`useSessionAfterHydration` holds `loggedIn` false
  // until mounted, so this runs once on a signed-in load too).
  watch(
    [commentIds, loggedIn],
    ([ids, signedIn], [, wasSignedIn]) => {
      if (!signedIn) return;
      const toLoad = wasSignedIn ? ids : allComments().map((comment) => comment.id);
      void loadLikedComments(toLoad);
    },
    { immediate: isClient },
  );

  const onReplyAdd = async (data: BlogComment) => {
    options.onReplyAdd(data);
  };

  const addCommentFormSchema: DynamicFormSchema = {
    fields: [
      {
        label: '',
        id: `content-${blogPostId()}`,
        name: 'content',
        as: 'textarea',
        rules: z
          .string({
            error: (issue) => (issue.input === undefined ? t('validation.required') : undefined),
          })
          .max(1000),
        autocomplete: 'on',
        condition: null,
        disabledCondition: null,
        readonly: false,
        required: true,
        placeholder: t('reply.placeholder'),
        type: 'text',
        ui: {
          root: 'w-full',
        },
      },
    ],
  };

  async function onAddCommentSubmit(values: Record<string, any>) {
    try {
      const created = await $api('/api/blog/comments', {
        method: 'POST',
        body: {
          post: Number(blogPostId()),
          user: Number(user?.()?.id),
          translations: {
            [locale()]: {
              content: values.content,
            },
          },
        },
      });
      options.onReplyAdd(created);
      toast.add({
        title: t(created.approved ? 'add.success' : 'add.pending'),
        color: 'success',
      });
    } catch (error) {
      log.error({ action: 'comments:add', error });
      notify('blog-comments:add', error, { title: t('add.error') });
      return;
    }
    // A refetch never rejects: `useApi` keeps its error in `error`.
    await refresh();
  }

  const scrollToComments = () => {
    if (window.location.hash === `#${BLOG_POST_COMMENTS_ID}`) {
      nextRender(() => {
        const commentsElement = document.getElementById(BLOG_POST_COMMENTS_ID);
        if (commentsElement) {
          commentsElement.scrollIntoView({ behavior: 'smooth' });
        }
      });
    }
  };

  // `enabled` blocks these refreshes too while the store has comments off.
  watch(
    () => cursorState()[PaginationCursorStateEnum.BLOG_POST_COMMENTS],
    async () => {
      await refresh();
    },
  );

  // A page the request moves on from stays in the list. Only a browser sees
  // the data change, so nothing here is needed to draw the first page.
  watch(comments, (_, previous) => {
    if (previous?.results?.length) earlierComments.set([...previous.results, ...earlierComments()]);
  });

  watch(
    () => route.query.comment_page,
    async () => {
      await refresh();
    },
  );

  onMounted(() => {
    scrollToComments();
  });

  await request;

  return {
    blogCommentsEnabled,
    loggedIn,
    isOpen,
    allComments,
    isLoading,
    isLoadingMore,
    pagination,
    showCommentsList,
    showEmptyState,
    showLoadMoreButton,
    loadMoreComments,
    onReplyAdd,
    addCommentFormSchema,
    onAddCommentSubmit,
  };
}
