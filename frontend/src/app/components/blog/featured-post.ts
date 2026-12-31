import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiBadge } from '@ui/badge/badge';
import { orDefault } from '@ui/core/theme';
import { LinkTo } from '@ui/link/link-to';
import type { BlogPost } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ShopTime } from '@app/components/shop-time';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './featured-post.i18n';
import { BlogLevel } from './level';

/**
 * The blog's featured post, as the board opens the index with it: the
 * picture large on one side, on the other a "Featured" tag, its
 * category, the title in the display face, the subtitle as the lead,
 * and when it was published and how long it takes to read.
 *
 * One target: the title's link stretches over the whole block. The post
 * carries its author as an id only, so no author is named here.
 */
@Component({
  selector: 'app-blog-featured-post',
  imports: [BlogLevel, ImgWithFallback, LinkTo, ShopTime, UiBadge],
  host: { 'data-host': '' },
  templateUrl: './featured-post.html',
})
export class BlogFeaturedPost {
  readonly post = input.required<BlogPost>();

  /** The post's category, named — the post carries only its id. */
  readonly categoryName = input<string>();

  readonly imgLoading = input<'lazy' | 'eager', 'lazy' | 'eager' | undefined>('eager', {
    transform: orDefault<'lazy' | 'eager'>('eager'),
  });
  readonly imgFetchPriority = input<'high' | 'low' | 'auto', 'high' | 'low' | 'auto' | undefined>('high', {
    transform: orDefault<'high' | 'low' | 'auto'>('high'),
  });
  readonly preload = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  protected readonly i18n = useStoreI18n('components/Blog/FeaturedPost', MESSAGES);
  private readonly localePath = useLocalePath();
  private readonly urls = useUrls();
  protected readonly coverPosition = useBlogCoverPosition();
  protected readonly title = computed(() => extractTranslated(this.post(), 'title', this.i18n.locale()) ?? '');
  protected readonly subtitle = computed(() => extractTranslated(this.post(), 'subtitle', this.i18n.locale()) ?? '');
  protected readonly url = computed(() =>
    this.localePath({ path: this.urls.blogPostUrl(this.post().id, this.post().slug) }),
  );
}
