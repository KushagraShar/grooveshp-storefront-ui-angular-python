import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiCarousel } from '@ui/carousel/carousel';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { BlogPost } from '@shared/openapi/types.gen';
import type { SectionColorScheme } from '@shared/types/builder';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { BlogPostCard } from '@app/components/blog/post/card';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useDevice } from '@app/composables/use-device';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { PageSectionBand } from './band';
import { MESSAGES } from './blog-posts-carousel.i18n';

/**
 * Arrows on the rail's own edges. Above it they would land on the
 * band's "all articles" link, which ends the same heading row.
 */
const carouselUi = {
  // Slides are `items-start` by default, so each takes its natural
  // height and the card's `h-full` has nothing to fill — one short
  // card and the whole row's bottom edge goes ragged.
  container: 'items-stretch',
  item: `
    basis-[86%] px-2
    sm:basis-1/2
    lg:basis-1/3
  `,
  // The `sm:` values are not redundant: the carousel's own
  // horizontal variant sets `sm:-start-12`/`sm:-end-12`, and a
  // breakpoint-less override does not replace a breakpointed class —
  // both survive the merge, and the arrows hung 48px outside the
  // container, scrolling the page sideways by 24px at 1440.
  prev: 'start-1 sm:start-1 top-1/3 -translate-y-1/2 shadow-lg',
  next: 'end-1 sm:end-1 top-1/3 -translate-y-1/2 shadow-lg',
};

const arrowButton = {
  color: 'neutral' as const,
  variant: 'solid' as const,
  size: 'md' as const,
  square: true,
};

/**
 * The store's writing as a swipeable rail.
 *
 * Same list and same cards as `blog_posts_grid`; only the reading
 * changes, which is the whole reason the two section types exist.
 */
@Component({
  selector: 'app-page-section-blog-posts-carousel',
  imports: [BlogPostCard, PageSectionBand, UiCarousel, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './blog-posts-carousel.html',
})
export class PageSectionBlogPostsCarousel {
  readonly title = input<string>();
  readonly heading = input<string>();
  readonly subheading = input<string>();

  /** The "see all" `button` part (`static`); hidden, none. */
  readonly seeAllButton = input<ButtonElementProps>();

  readonly surface = input<'default' | 'muted'>();
  readonly colorScheme = input<SectionColorScheme>();

  /** What the band lists: the posts, read by the page route. */
  readonly posts = input.required<ResolvedQuery<BlogPost, DataDescriptor<'blogPost'>>>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_TEXTS = BAND_TEXTS;
  protected readonly carouselUi = carouselUi;
  protected readonly arrowButton = arrowButton;

  protected readonly i18n = useStoreI18n('components/PageSection/BlogPostsCarousel', MESSAGES);
  private readonly localePath = useLocalePath();
  private readonly buttonElement = useButtonElement();
  protected readonly device = useDevice();

  /** "See all", the `seeAllButton` part: left empty, all posts, on the blog. */
  protected readonly seeAll = computed(() =>
    this.buttonElement(this.seeAllButton(), bandButtonLook(this.surface()), {
      label: this.i18n.t('all_posts'),
      to: this.localePath('blog'),
    }),
  );
}
