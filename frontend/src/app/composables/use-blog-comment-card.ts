import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import * as z from 'zod';
import { useState } from '@core/app-context';
import { useI18n } from '@core/i18n';
import { nextRender } from '@core/lifecycle';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { useToast } from '@ui/toast/use-toast';
import type { BlogComment } from '@shared/openapi/types.gen';
import { PaginationCursorStateEnum } from '@shared/types/enum/index';
import type { CursorState, Pagination, PaginationCursorStateType, PaginationType } from '@shared/types/pagination';
import { useUserStore } from '@app/stores/user';
import type { DynamicFormSchema } from '@app/types/form';
import { $api } from '@app/utils/api';
import { oneAtATime } from '@app/utils/one-at-a-time';
import { displayUserName } from '@app/utils/user-name';
import { useApiError } from './use-api-error';
import { usePagination } from './use-pagination';
import { useSignInThen } from './use-sign-in-then';
import { useSignedIn } from './use-signed-in';

/**
 * One comment card, apart from its drawing: its like count, its replies a
 * page at a time (fetched on first open, then by the replies' own cursor),
 * their like state, and the reply form. Shared by every drawing of the
 * card (`Blog/Post/Comments/Card` and the tenants' own); each passes its
 * own `t`, so the words stay in its own messages. The post is the one the
 * comment list was given (`blogPostId`), not the route's: a share link
 * draws a post at an address of its own.
 */
export function useBlogCommentCard(options: {
  comment: Signal<BlogComment>;
  blogPostId: Signal<string>;
  paginationType: Signal<PaginationType>;
  pageSize: Signal<number>;
  t: ReturnType<typeof useI18n>['t'];
  onReplyAdd: (comment: BlogComment) => void;
  onShowMoreReplies: (commentId: number) => void;
}) {
  const { comment, blogPostId, paginationType, pageSize, t } = options;

  const toast = useToast();
  const { notify } = useApiError();
  const { locale } = useI18n();
  const { user, loggedIn } = useUserSession();
  const signedIn = useSignedIn();
  const { loadLikedComments } = useUserStore();

  // The person, not the generated handle — see ``displayUserName``. A
  // comment outlives its author's account (Django's `user` is SET_NULL):
  // it then has no `user`, and is signed as a deleted account.
  const commenterName = computed(() => {
    const author = comment().user;
    return author ? displayUserName(author) : t('author.deleted');
  });

  const showReplyForm = signal(false);
  const replies = signal<Pagination<BlogComment> | null>(null);
  const pending = signal(false);
  const repliesFetched = signal(false);
  const allReplies = signal<BlogComment[]>([]);
  const showReplies = signal(false);
  const isLineHovered = signal(false);
  const likes = signal(comment().likesCount);

  const cursorState = useState<CursorState>('cursor-state');

  const cursorKey = computed<PaginationCursorStateType>(
    () => `${PaginationCursorStateEnum.BLOG_POST_COMMENTS}-${comment().id}`,
  );

  cursorState()[cursorKey()] = '';

  const cursor = computed(() => cursorState()[cursorKey()] ?? '');

  const likeClicked = (event: { blogCommentId: number; liked: boolean; likesCount: number }) => {
    likes.set(event.likesCount);
  };

  const replyCommentFormSchema: DynamicFormSchema = {
    fields: [
      {
        label: '',
        id: `content-${comment().id}`,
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

  const replyIds = computed(() => replies()?.results?.map((reply) => reply.id) ?? []);

  /** Load a page of replies and their like state; false when it failed. */
  const fetchReplies = async (cursorValue: string): Promise<boolean> => {
    pending.set(true);
    try {
      replies.set(
        await $api(`/api/blog/comments/${comment().id}/replies`, {
          method: 'GET',
          query: {
            cursor: cursorValue,
            paginationType: paginationType(),
            pageSize: pageSize(),
            languageCode: locale(),
          },
        }),
      );
      repliesFetched.set(true);
    } catch (error) {
      log.error({ action: 'comments:replies', error });
      notify('blog-comment:replies', error, { title: t('load.error') });
      showReplies.set(false);
      return false;
    } finally {
      pending.set(false);
    }
    await loadLikedComments(replyIds());
    return true;
  };

  // Replies load their like state only when fetched: a blog page is served
  // from a cache that knows no shopper, so the session can arrive after
  // replies are shown, and their likes must be fetched then.
  watch(loggedIn, (signedIn) => {
    if (signedIn && repliesFetched()) void loadLikedComments(replyIds());
  });

  async function onReplySubmit(values: Record<string, any>) {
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
          parent: Number(comment().id),
        },
      });
      options.onReplyAdd(created);
      toast.add({
        title: t(created.approved ? 'add.success' : 'add.pending'),
        color: 'success',
      });
      showReplyForm.set(false);
    } catch (error) {
      log.error({ action: 'comments:reply', error });
      notify('blog-comment:reply', error, { title: t('add.error') });
      return;
    }
    if (await fetchReplies(cursor())) showReplies.set(true);
  }

  const openReplyForm = async () => {
    showReplyForm.set(true);
    await nextRender();
    const form = document.getElementById(`reply-comment-form-${comment().id}`);
    if (form) {
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const { open: signInOpen, ask: askToSignIn } = useSignInThen(openReplyForm);

  const exclusively = oneAtATime();
  const onReplyButtonClick = () =>
    exclusively(async () => {
      if (!(await signedIn())) {
        askToSignIn();
        return;
      }
      if (showReplyForm()) {
        showReplyForm.set(false);
        return;
      }
      await openReplyForm();
    });

  const onShowMoreRepliesButtonClick = async () => {
    showReplies.set(!showReplies());

    if (showReplies() && allReplies().length === 0) {
      options.onShowMoreReplies(comment()?.id);
      await fetchReplies(cursor());
    }
  };

  const hasReplies = computed(() => {
    return allReplies().length > 0 || (comment()?.hasReplies ?? false);
  });

  const totalReplies = computed(() => {
    return allReplies().length + (comment()?.repliesCount ?? 0);
  });

  const pagination = computed(() => {
    if (!replies()?.count) return;
    return usePagination<BlogComment>(replies()!);
  });

  watch(
    () => cursorState()[cursorKey()],
    async (newValue) => {
      if (!newValue) return;
      await fetchReplies(newValue);
    },
    { deep: true },
  );

  watch(
    replies,
    (newValue) => {
      if (newValue && newValue.results?.length) {
        const repliesMap = new Map(allReplies().map((reply) => [reply.id, reply]));
        newValue.results.forEach((newReply) => {
          repliesMap.set(newReply.id, newReply);
        });
        let sortedReplies;
        if (paginationType() === 'cursor') {
          sortedReplies = [...repliesMap.values()].sort((a, b) => {
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          });
          allReplies.set(sortedReplies);
        } else {
          sortedReplies = newValue.results.sort((a, b) => {
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
          });
          allReplies.set(sortedReplies);
        }
      }
    },
    { deep: true, immediate: true },
  );

  return {
    commenterName,
    showReplyForm,
    signInOpen,
    allReplies,
    pending,
    repliesFetched,
    showReplies,
    isLineHovered,
    likes,
    cursorKey,
    likeClicked,
    replyCommentFormSchema,
    onReplySubmit,
    onReplyButtonClick,
    onShowMoreRepliesButtonClick,
    hasReplies,
    totalReplies,
    pagination,
  };
}
