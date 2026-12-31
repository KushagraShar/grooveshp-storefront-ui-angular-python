import { Component, input, output, signal } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { orDefault } from '@ui/core/theme';
import { UiIcon } from '@ui/icon/icon';
import type { BlogComment } from '@shared/openapi/types.gen';
import { PaginationCursorStateEnum, PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import { DynamicForm } from '@app/components/dynamic-form/dynamic-form';
import { WebsideAccountLoginFormModal } from '@app/components/variants/webside/account/login/form-modal';
import { WebsidePagination } from '@app/components/variants/webside/pagination/pagination';
import { useBlogPostComments } from '@app/composables/use-blog-post-comments';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './comments.i18n';
import { WebsideBlogPostCommentsList } from './list';
import { WebsideBlogPostCommentsSummary } from './summary';

@Component({
  selector: 'app-webside-blog-post-comments',
  imports: [
    DynamicForm,
    UiAttrs,
    UiButton,
    UiIcon,
    WebsideAccountLoginFormModal,
    WebsideBlogPostCommentsList,
    WebsideBlogPostCommentsSummary,
    WebsidePagination,
  ],
  host: { 'data-host': '' },
  templateUrl: './comments.html',
})
export class WebsideBlogPostComments {
  readonly blogPostId = input.required<string>();
  readonly commentsCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly displayImageOf = input.required<'user' | 'blogPost'>();
  readonly paginationType = input<PaginationType, PaginationType | undefined>(PaginationTypeEnum.CURSOR, {
    transform: orDefault<PaginationType>(PaginationTypeEnum.CURSOR),
  });
  readonly pageSize = input<number, number | undefined>(3, { transform: orDefault<number>(3) });

  readonly replyAdd = output<BlogComment>();

  readonly rootAttrs = input<RootAttrs>();

  protected readonly PaginationCursorStateEnum = PaginationCursorStateEnum;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Blog/Post/Comments/index', MESSAGES);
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
