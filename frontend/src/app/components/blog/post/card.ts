import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { useShare } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { setup, useMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { watch } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiDynamic } from '@ui/core/dynamic';
import { UiPrimitive } from '@ui/core/primitive';
import { orDefault } from '@ui/core/theme';
import { LinkTo } from '@ui/link/link-to';
import { BLOG_POST_COMMENTS_ID } from '@shared/constants/index';
import type { BlogPost } from '@shared/openapi/types.gen';
import { BlogLevel } from '@app/components/blog/level';
import { ButtonBlogPostLike } from '@app/components/button/blog/post/like';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ShopTime } from '@app/components/shop-time';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { blogPostCount } from '@app/utils/blog-post-count';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './card.i18n';

/**
 * One post, wherever posts are listed.
 *
 * ONE component at every width. The picture sits above the words, on the
 * page's own surface, and the grid decides how many fit a row. No
 * `content-visibility: auto` on the lazily loaded `<img>`: it keeps the
 * image from ever loading.
 *
 * Structured like `Product/Card`: the title's link stretches over the
 * whole card, so the card is one target, and the controls sit on a
 * higher layer and stay clickable.
 */
@Component({
  selector: 'app-blog-post-card',
  imports: [
    BlogLevel,
    ButtonBlogPostLike,
    ImgWithFallback,
    LinkTo,
    ShopTime,
    UiBadge,
    UiButton,
    UiDynamic,
    UiPrimitive,
  ],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class BlogPostCard {
  readonly post = input.required<BlogPost>();

  /** `li` inside a list; `div` inside a carousel or a grid that is not one. */
  readonly as = input<'li' | 'div' | 'article', 'li' | 'div' | 'article' | undefined>('li', {
    transform: orDefault<'li' | 'div' | 'article'>('li'),
  });
  /** `as`, which a template cannot read by its own name: the word is part of the template language. */
  protected readonly tag = this.as;

  /**
   * The level the title takes in the page's outline: `h2` on a page
   * whose `h1` is the listing, `h3` inside a band that already has its
   * own `h2`.
   */
  readonly headingLevel = input<'h2' | 'h3', 'h2' | 'h3' | undefined>('h2', {
    transform: orDefault<'h2' | 'h3'>('h2'),
  });

  readonly imgLoading = input<'lazy' | 'eager', 'lazy' | 'eager' | undefined>('lazy', {
    transform: orDefault<'lazy' | 'eager'>('lazy'),
  });
  readonly imgFetchPriority = input<'high' | 'low' | 'auto', 'high' | 'low' | 'auto' | undefined>('auto', {
    transform: orDefault<'high' | 'low' | 'auto'>('auto'),
  });
  readonly preload = input(false, { transform: booleanAttribute });
  readonly showShareButton = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  /**
   * The post's category, named. The post carries only the category's id,
   * so a list that knows its categories passes the name; without it the
   * card shows no category.
   */
  readonly categoryName = input<string>();

  protected readonly UiButton = UiButton;
  protected readonly BLOG_POST_COMMENTS_ID = BLOG_POST_COMMENTS_ID;

  protected readonly mounted = useMounted();

  protected readonly vm = setup(() => {
    const { t, locale } = useStoreI18n('components/Blog/Post/Card', MESSAGES);
    const localePath = useLocalePath();
    const { blogPostUrl } = useUrls();
    const coverPosition = useBlogCoverPosition();
    const blogCommentsEnabled = useStoreFeature('blogComments');
    const commentButton = computed(() => {
      const count = this.post().commentsCount;
      return blogPostCount(count, t('comments.label'), t('comments', { count }, count));
    });
    const title = computed(() => extractTranslated(this.post(), 'title', locale()) ?? '');
    const subtitle = computed(() => extractTranslated(this.post(), 'subtitle', locale()) ?? '');
    const url = computed(() => localePath({ path: blogPostUrl(this.post().id, this.post().slug) }));
    /**
     * The count the like button shows. Seeded from the post and moved by
     * the button's own event, so a like is visible at once rather than
     * after the listing refetches.
     */
    const likesCount = signal(this.post().likesCount);
    watch(
      () => this.post().likesCount,
      (count) => {
        likesCount.set(count);
      },
    );
    const onLike = ({ likesCount: count }: { blogPostId: number; liked: boolean; likesCount: number }) => {
      likesCount.set(count);
    };
    // Web Share support and the page's own URL are only knowable in the
    // browser, so the button is client-only.
    const shareOptions = computed(() => ({
      title: title(),
      text: subtitle(),
      url: isClient ? new URL(url(), window.location.origin).href : '',
    }));
    const { share, isSupported } = useShare(shareOptions);
    const startShare = async () => {
      try {
        await share();
      } catch (error) {
        log.error({ action: 'share:failed', error });
      }
    };
    return {
      t,
      locale,
      coverPosition,
      blogCommentsEnabled,
      commentButton,
      title,
      url,
      likesCount,
      onLike,
      isSupported,
      startShare,
    };
  });
}
