import { Component, computed, input } from '@angular/core';
import { setup } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { BlogPost } from '@shared/openapi/types.gen';
import { WebsideBlogPostCardDesktop } from '@app/components/variants/webside/blog/post/card/desktop';
import { WebsideBlogPostCardMobile } from '@app/components/variants/webside/blog/post/card/mobile';
import { useDevice } from '@app/composables/use-device';
import { useLikedBlogPosts } from '@app/composables/use-liked-blog-posts';

/**
 * The posts of a band in webside's own cards (`blog_post_list`, `resolvePart`),
 * in the grid the blog's own list draws.
 *
 * Below the fold of the page it sits on, so every card lazy-loads at the
 * default priority and keeps the real LCP's bandwidth.
 */
@Component({
  selector: 'app-webside-blog-post-band-grid',
  imports: [UiAttrs, UiDynamic],
  host: { 'data-host': '' },
  templateUrl: './band-grid.html',
})
export class WebsideBlogPostBandGrid {
  readonly posts = input.required<readonly BlogPost[]>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly vm = setup(() => {
    const { isMobileOrTablet } = useDevice();
    const BlogPostCard = computed(() => (isMobileOrTablet() ? WebsideBlogPostCardMobile : WebsideBlogPostCardDesktop));
    // The shopper's likes among the posts on screen, for each card's button.
    useLikedBlogPosts(() => this.posts().map((post) => post.id));
    return { BlogPostCard };
  });
}
