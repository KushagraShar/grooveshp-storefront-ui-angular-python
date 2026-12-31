import { Component, computed, input } from '@angular/core';
import { useI18n, useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { BlogPost } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ShopTime } from '@app/components/shop-time';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useUrls } from '@app/composables/use-urls';
import { phoneHidden } from '@app/utils/phone-limit';
import { extractTranslated } from '@app/utils/translate';
import { BlogLevel } from './level';

/**
 * A few posts in the bold look of their band (`blog_posts_grid` with
 * `look: 'bold'`, every design): `Blog/Rail`'s teaser drawn the bold way.
 * Each post is a 16:10 photograph, one line of "category · minutes · date"
 * (the category in the accent, no badge) and its title; three in a row on a
 * desk, 24px apart across and 28px down; on a phone the row to swipe, or with
 * `phoneLayout: 'list'` compact rows, each ruled above, the thumbnail beside
 * "category · minutes" and the title. `phoneLimit` hides the posts past it
 * below `sm` (CSS, so the cached render is one for every device).
 *
 * Each post is one link: its title's, stretched over the card.
 */
@Component({
  selector: 'app-blog-rail-bold',
  imports: [BlogLevel, ImgWithFallback, LinkTo, ShopTime, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './rail-bold.html',
})
export class BlogRailBold {
  readonly posts = input.required<BlogPost[]>();

  /** The name of a post's category, when the band knows it. */
  readonly categoryName = input<(id: number) => string | undefined>();

  /** Below `sm`: the row to swipe (the default) or a list of compact rows. */
  readonly phoneLayout = input<'list'>();

  /** How many of the posts a phone shows, the first ones; all of them when unset. */
  readonly phoneLimit = input<number>();

  /** `Blog/Rail`'s texts (its `useStoreI18n` namespace), so a store's edited wording follows the look. */
  readonly texts = input.required<(key: string, named?: Record<string, unknown>, plural?: number) => string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly phoneHidden = phoneHidden;

  protected readonly vm = setup(() => {
    const { locale } = useI18n();
    const t = this.texts();
    const localePath = useLocalePath();
    const { blogPostUrl } = useUrls();
    const coverPosition = useBlogCoverPosition();
    const title = (post: BlogPost) => extractTranslated(post, 'title', locale()) ?? '';
    const list = computed(() => this.phoneLayout() === 'list');
    return { locale, t, localePath, blogPostUrl, coverPosition, title, list };
  });
}
