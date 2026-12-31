import { Component, input, output } from '@angular/core';
import { setup } from '@core/lifecycle';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { BlogComment } from '@shared/openapi/types.gen';
import { useBlogCommentList } from '@app/composables/use-blog-comment-list';
import { BlogPostCommentsCard } from './card';

@Component({
  selector: 'app-blog-post-comments-list',
  imports: [BlogPostCommentsCard],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class BlogPostCommentsList {
  /** The post the comments are under (`Blog/Post/Comments`'s). */
  readonly blogPostId = input.required<string>();

  readonly commentsCount = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly comments = input.required<BlogComment[] | null>();
  readonly displayImageOf = input.required<'user' | 'blogPost'>();

  readonly replyAdd = output<BlogComment>();

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const { userHasCommented, sortedComments } = useBlogCommentList(() => this.comments());
    const onReplyAdd = (data: BlogComment) => {
      this.replyAdd.emit(data);
    };
    return { userHasCommented, sortedComments, onReplyAdd };
  });
}
