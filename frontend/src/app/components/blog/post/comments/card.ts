import { Component, input, output } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { BlogComment } from '@shared/openapi/types.gen';
import { PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import { AccountLoginFormModal } from '@app/components/account/login/form-modal';
import { ButtonBlogCommentLike } from '@app/components/button/blog/comment/like';
import { DynamicForm } from '@app/components/dynamic-form/dynamic-form';
import { Pagination } from '@app/components/pagination/pagination';
import { ReadMore } from '@app/components/read-more';
import { ShopTime } from '@app/components/shop-time';
import { UserAvatar } from '@app/components/user/avatar';
import { useBlogCommentCard } from '@app/composables/use-blog-comment-card';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './card.i18n';
import { BlogPostCommentsReadingBadge } from './reading-badge';

@Component({
  selector: 'app-blog-post-comments-card',
  imports: [
    AccountLoginFormModal,
    BlogPostCommentsReadingBadge,
    ButtonBlogCommentLike,
    DynamicForm,
    Pagination,
    ReadMore,
    ShopTime,
    UiButton,
    UserAvatar,
  ],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class BlogPostCommentsCard {
  readonly comment = input.required<BlogComment>();

  /** The post the comment is under, as the comment list was given it. */
  readonly blogPostId = input.required<string>();

  readonly depth = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly paginationType = input<PaginationType, PaginationType | undefined>(PaginationTypeEnum.CURSOR, {
    transform: orDefault<PaginationType>(PaginationTypeEnum.CURSOR),
  });
  readonly pageSize = input<number, number | undefined>(4, { transform: orDefault<number>(4) });
  readonly maxDepth = input<number, number | undefined>(3, { transform: orDefault<number>(3) });
  readonly displayImageOf = input.required<'user' | 'blogPost'>();

  readonly replyAdd = output<BlogComment>();
  readonly showMoreReplies = output<number>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly extractTranslated = extractTranslated;

  protected readonly vm = setup(() => {
    const { t, locale } = useStoreI18n('components/Blog/Post/Comments/Card', MESSAGES);
    const {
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
    } = useBlogCommentCard({
      comment: this.comment,
      blogPostId: this.blogPostId,
      paginationType: this.paginationType,
      pageSize: this.pageSize,
      t,
      onReplyAdd: (reply) => this.replyAdd.emit(reply),
      onShowMoreReplies: (commentId) => this.showMoreReplies.emit(commentId),
    });
    return {
      t,
      locale,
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
  });
}
