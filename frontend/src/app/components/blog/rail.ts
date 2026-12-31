import { booleanAttribute, Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiBadge } from '@ui/badge/badge';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { LinkTo } from '@ui/link/link-to';
import type { BlogPost } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ShopTime } from '@app/components/shop-time';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { phoneHidden } from '@app/utils/phone-limit';
import { extractTranslated } from '@app/utils/translate';
import { BlogLevel } from './level';
import { BlogRailBold } from './rail-bold';
import { MESSAGES } from './rail.i18n';

/**
 * A few posts, for a band on a page that is not `/blog`. Presentational
 * — the band above gets the posts read (a data setting the page route
 * resolved), because it has to know whether to render its heading at all.
 *
 * Each post is the photograph on a sunken tile, its category and date,
 * and its title — what a reader decides on; the likes, comments and
 * standfirst of the `/blog` card would be noise in a teaser. Three in a
 * row on a desk; on a phone the row scrolls sideways under the thumb,
 * a card and a half wide, so it reads as more to swipe to.
 *
 * Structured like `Product/Card`: the title's link stretches over the
 * whole card, so the card is one target.
 *
 * `phoneLayout: 'list'` draws the posts below `sm` as compact rows
 * instead: the thumbnail beside "category · reading time" and the title,
 * each row one link at least 92px tall (a 68px thumbnail and its padding).
 * The same list as a grid on each row, so nothing moves in the markup and
 * from `sm` up it is the row as ever.
 */
@Component({
  selector: 'app-blog-rail',
  imports: [BlogLevel, BlogRailBold, ImgWithFallback, LinkTo, ShopTime, UiAttrs, UiBadge],
  host: { 'data-host': '' },
  templateUrl: './rail.html',
})
export class BlogRail {
  readonly posts = input.required<BlogPost[]>();

  /** The name of a post's category, when the band knows it. */
  readonly categoryName = input<(id: number) => string | undefined>();

  /** A grid at every width rather than a row to swipe: for a band that adds posts below, where more posts out of sight to the right would read as nothing happening. */
  readonly stacked = input(false, { transform: booleanAttribute });

  /** Below `sm`: the row to swipe (`row`, the default) or a list of compact rows. */
  readonly phoneLayout = input<'list'>();

  /** How many of the posts a phone shows, the first ones; all of them when unset (`data-phone-hidden`, `main.css`). */
  readonly phoneLimit = input<number>();

  /** `bold`: the bold teaser (`Blog/RailBold`), with this rail's texts. A `stacked` rail keeps this look. */
  readonly look = input<'bold'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly phoneHidden = phoneHidden;

  protected readonly i18n = useStoreI18n('components/Blog/Rail', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly urls = useUrls();
  protected readonly coverPosition = useBlogCoverPosition();
  protected readonly title = (post: BlogPost) => extractTranslated(post, 'title', this.i18n.locale()) ?? '';
  protected readonly list = computed(() => this.phoneLayout() === 'list' && !this.stacked());

  /** This rail's texts, for its bold look (`Blog/RailBold`). */
  protected readonly texts = (key: string, named: Record<string, unknown> = {}, plural?: number) =>
    plural === undefined ? this.i18n.t(key, named) : this.i18n.t(key, named, plural);
}
