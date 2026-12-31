import { booleanAttribute, Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { cx } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { BlogPost } from '@shared/openapi/types.gen';
import { shopDay } from '@shared/utils/shop-day';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ShopTime } from '@app/components/shop-time';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { BAND_CARD } from '@app/utils/band-ground';
import { phoneHidden } from '@app/utils/phone-limit';
import { extractTranslated } from '@app/utils/translate';
import { BlogLevel } from './level';
import { MESSAGES } from './rail-magazine.i18n';

const SEASON_BY_MONTH = [
  'winter',
  'winter',
  'spring',
  'spring',
  'spring',
  'summer',
  'summer',
  'summer',
  'autumn',
  'autumn',
  'autumn',
  'winter',
] as const;

/**
 * A few posts in the magazine look of their band (`look: 'magazine'`, every
 * design): `Blog/Rail`'s teaser as season cards. Each names the season its post
 * was published in with the month and year beside it, then the title, the
 * subtitle and the level when the post has them, and a "read" link that carries
 * the title for a screen reader.
 *
 * The season and the month are the shop's calendar's (`ShopTime`). A grid that fills its row from `md` up; on a phone a row to swipe,
 * or one under the other (`phoneLayout: 'list'`, and a `stacked` rail, whose
 * added posts would land out of sight to the right).
 */
@Component({
  selector: 'app-blog-rail-magazine',
  imports: [BlogLevel, ImgWithFallback, LinkTo, ShopTime],
  host: { 'data-host': '' },
  templateUrl: './rail-magazine.html',
})
export class BlogRailMagazine {
  readonly posts = input.required<BlogPost[]>();
  readonly stacked = input(false, { transform: booleanAttribute });
  readonly phoneLayout = input<'list'>();
  readonly phoneLimit = input<number>();

  protected readonly BAND_CARD = BAND_CARD;
  protected readonly cx = cx;
  protected readonly phoneHidden = phoneHidden;

  protected readonly i18n = useStoreI18n('components/Blog/RailMagazine', MESSAGES);
  private readonly urls = useUrls();
  private readonly localePath = useLocalePath();
  protected readonly coverPosition = useBlogCoverPosition();
  protected readonly swiped = computed(() => !this.stacked() && this.phoneLayout() !== 'list');

  protected readonly cards = computed(() =>
    this.posts().map((post) => ({
      id: post.id,
      image: post.mainImagePath,
      title: extractTranslated(post, 'title', this.i18n.locale()) ?? '',
      subtitle: extractTranslated(post, 'subtitle', this.i18n.locale()),
      level: post.level,
      publishedAt: post.publishedAt,
      season: post.publishedAt
        ? this.i18n.t(`seasons.${SEASON_BY_MONTH[Number(shopDay(post.publishedAt).slice(5, 7)) - 1]}`)
        : undefined,
      url: this.localePath({ path: this.urls.blogPostUrl(post.id, post.slug) }),
    })),
  );
}
