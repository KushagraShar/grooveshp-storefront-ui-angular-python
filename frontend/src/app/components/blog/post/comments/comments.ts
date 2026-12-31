import { Component, input, output, signal } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import { UiIcon } from '@ui/icon/icon';
import { BLOG_POST_COMMENTS_ID } from '@shared/constants/index';
import type { BlogComment } from '@shared/openapi/types.gen';
import { PaginationCursorStateEnum, PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import { AccountLoginFormModal } from '@app/components/account/login/form-modal';
import { DynamicForm } from '@app/components/dynamic-form/dynamic-form';
import { Pagination } from '@app/components/pagination/pagination';
import { useBlogPostComments } from '@app/composables/use-blog-post-comments';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './comments.i18n';
import { BlogPostCommentsList } from './list';
import { BlogPostCommentsSummary } from './summary';

@Component({
  selector: 'app-blog-post-comments',
  imports: [
    AccountLoginFormModal,
    BlogPostCommentsList,
    BlogPostCommentsSummary,
    DynamicForm,
    Pagination,
    UiAttrs,
    UiButton,
    UiIcon,
  ],
  host: { 'data-host': '' },
  templateUrl: './comments.html',
})
export class BlogPostComments {
  readonly blogPostId = input.required<string>();
  readonly commentsCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly displayImageOf = input.required<'user' | 'blogPost'>();
  readonly paginationType = input<PaginationType, PaginationType | undefined>(PaginationTypeEnum.CURSOR, {
    transform: orDefault<PaginationType>(PaginationTypeEnum.CURSOR),
  });
  readonly pageSize = input<number, number | undefined>(3, { transform: orDefault<number>(3) });

  readonly replyAdd = output<BlogComment>();

  readonly rootAttrs = input<RootAttrs>();

  protected readonly BLOG_POST_COMMENTS_ID = BLOG_POST_COMMENTS_ID;
  protected readonly PaginationCursorStateEnum = PaginationCursorStateEnum;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Blog/Post/Comments/index', MESSAGES);
    const writingFirstComment = signal(false);
    const {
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
    } = await useBlogPostComments({
      blogPostId: this.blogPostId,
      paginationType: this.paginationType,
      pageSize: this.pageSize,
      t,
      onReplyAdd: (comment) => this.replyAdd.emit(comment),
    });
    return {
      t,
      writingFirstComment,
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
  });
}
