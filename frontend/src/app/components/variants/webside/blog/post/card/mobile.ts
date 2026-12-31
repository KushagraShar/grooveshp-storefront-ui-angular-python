import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { useShare } from '@core/browser';
import { useI18n, useLocalePath } from '@core/i18n';
import { setup, useMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { watchEffect } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import { styleText } from '@ui/core/style-text';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { BlogPost } from '@shared/openapi/types.gen';
import type { ImageLoading } from '@shared/types/utility/index';
import { Anchor } from '@app/components/anchor';
import { BlogLevel } from '@app/components/blog/level';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { WebsideButtonBlogPostLike } from '@app/components/variants/webside/button/blog/post/like';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useUrls } from '@app/composables/use-urls';
import { WEBSIDE_PHONE_CARD_PICTURE } from '@app/utils/blog-card';
import { blogCommentCount } from '@app/utils/blog-post-count';
import { extractTranslated } from '@app/utils/translate';

@Component({
  selector: 'app-webside-blog-post-card-mobile',
  imports: [Anchor, BlogLevel, ImgWithFallback, UiButton, UiPrimitive, UiSkeleton, UiSlot, WebsideButtonBlogPostLike],
  host: { 'data-host': '' },
  templateUrl: './mobile.html',
})
export class WebsideBlogPostCardMobile {
  readonly post = input.required<BlogPost>();

  // The picture's shape is 16:10 (landscape, see `WEBSIDE_PHONE_CARD_PICTURE`).
  // The portrait 575x670 it replaced made a card 1.17 times as tall as it is
  // wide, and the list ran far down a phone. The two sizes set the rendition
  // Media Stream is asked for (every srcset candidate keeps this ratio) and
  // the element's `aspect-ratio`, so the layout holds the room before the
  // image loads.
  readonly imgWidth = input<number, number | undefined>(WEBSIDE_PHONE_CARD_PICTURE.width, {
    transform: orDefault<number>(WEBSIDE_PHONE_CARD_PICTURE.width),
  });

  readonly imgHeight = input<number, number | undefined>(WEBSIDE_PHONE_CARD_PICTURE.height, {
    transform: orDefault<number>(WEBSIDE_PHONE_CARD_PICTURE.height),
  });
  readonly showShareButton = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly imgLoading = input<ImageLoading>();
  readonly imgFetchPriority = input<string, string | undefined>('auto', { transform: orDefault<string>('auto') });
  readonly preload = input(false, { transform: booleanAttribute });
  readonly as = input<string, string | undefined>('li', { transform: orDefault<string>('li') });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly styleText = styleText;
  protected readonly cx = cx;
  protected readonly extractTranslated = extractTranslated;
  protected readonly blogCommentCount = blogCommentCount;

  protected readonly mounted = useMounted();

  protected readonly vm = setup(() => {
    const { blogPostUrl } = useUrls();
    const coverPosition = useBlogCoverPosition();
    const localLikesCount = signal(0);
    const { t, locale } = useI18n();
    const localePath = useLocalePath();
    const postUrl = computed(() => {
      if (!this.post()) return '';
      return localePath({ name: 'blog-post-id-slug', params: { id: this.post().id, slug: this.post().slug } });
    });
    const alt = computed(() => {
      return extractTranslated(this.post(), 'title', locale());
    });
    const shareOptions = computed(() => ({
      title: extractTranslated(this.post(), 'title', locale()),
      text: extractTranslated(this.post(), 'subtitle', locale()) || '',
      url: isClient ? postUrl() : '',
    }));
    const { share, isSupported } = useShare(shareOptions);
    const startShare = async () => {
      try {
        await share();
      } catch (error) {
        log.error({ action: 'share:failed', error });
      }
    };
    watchEffect(() => {
      if (this.post()?.likesCount !== undefined) {
        localLikesCount.set(this.post().likesCount);
      }
    });
    const likeClicked = (event: { blogPostId: number; liked: boolean; likesCount: number }) => {
      localLikesCount.set(event.likesCount);
    };
    return {
      blogPostUrl,
      coverPosition,
      localLikesCount,
      t,
      locale,
      localePath,
      alt,
      isSupported,
      startShare,
      likeClicked,
    };
  });
}
