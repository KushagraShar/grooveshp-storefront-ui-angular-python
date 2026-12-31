import { Component, input, output } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { BlogComment } from '@shared/openapi/types.gen';
import { PaginationTypeEnum } from '@shared/types/enum/index';
import type { PaginationType } from '@shared/types/pagination';
import { BlogPostCommentsReadingBadge } from '@app/components/blog/post/comments/reading-badge';
import { DynamicForm } from '@app/components/dynamic-form/dynamic-form';
import { ShopTime } from '@app/components/shop-time';
import { UserAvatar } from '@app/components/user/avatar';
import { WebsideAccountLoginFormModal } from '@app/components/variants/webside/account/login/form-modal';
import { WebsideButtonBlogCommentLike } from '@app/components/variants/webside/button/blog/comment/like';
import { WebsidePagination } from '@app/components/variants/webside/pagination/pagination';
import { WebsideReadMore } from '@app/components/variants/webside/read-more';
import { useBlogCommentCard } from '@app/composables/use-blog-comment-card';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './card.i18n';

@Component({
  selector: 'app-webside-blog-post-comments-card',
  imports: [
    BlogPostCommentsReadingBadge,
    DynamicForm,
    ShopTime,
    UiButton,
    UserAvatar,
    WebsideAccountLoginFormModal,
    WebsideButtonBlogCommentLike,
    WebsidePagination,
    WebsideReadMore,
  ],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class WebsideBlogPostCommentsCard {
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
    const { t, locale } = useStoreI18n('components/variants/webside/Blog/Post/Comments/Card', MESSAGES);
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
