import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import type { BlogPost } from '@shared/openapi/types.gen';
import type { SectionColorScheme } from '@shared/types/builder';
import { BlogLevel } from '@app/components/blog/level';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import type { ButtonElement } from '@app/composables/use-button-element';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUrls } from '@app/composables/use-urls';
import { colorSchemeClass } from '@app/utils/color-scheme';
import { phoneHidden } from '@app/utils/phone-limit';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './blog-posts-feature.i18n';
import { PageSectionButton } from './button';

/**
 * A band of posts drawn as one FEATURE card (`blog_posts_grid` with
 * `layout: 'feature'`): the topic's icon, eyebrow, heading, sub-line and its
 * button on one side, a few of its posts on the other. On a phone the copy,
 * then each post as a compact row (the thumbnail beside its reading time and
 * title), then the button across the card, last, where the thumb ends.
 *
 * The card, not the band, takes the section's colour scheme
 * (`colorSchemeClass`), so a dark card sits on the page's own ground, its
 * graph-paper lattice behind it. Every colour is a token, so the card is the
 * store's in either scheme and in every design.
 *
 * Each post is one link: its title's, stretched over the card.
 *
 * The button is the section's `seeAllButton` part, as drawn
 * (`useButtonElement`); hidden, the card has none. A colour or style the
 * merchant left to it is the card's own (the scheme's inverted surface, bold,
 * with its arrow), and so are its type and padding without a chosen size.
 */
@Component({
  selector: 'app-page-section-blog-posts-feature',
  imports: [BlogLevel, ImgWithFallback, LinkTo, PageSectionButton, UiAttrs, UiContainer, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './blog-posts-feature.html',
})
export class PageSectionBlogPostsFeature {
  readonly eyebrow = input<string>();
  readonly heading = input.required<string>();
  readonly subheading = input<string>();

  /** The icon on the copy's tile, `i-<set>:<name>`; none, no tile. */
  readonly icon = input<string>();

  /** "See all", as drawn. */
  readonly button = input<ButtonElement>();

  readonly colorScheme = input<SectionColorScheme>();
  readonly posts = input.required<readonly BlogPost[]>();

  /** How many of the posts a phone shows, the first ones; all of them when unset (`phoneHidden`). */
  readonly phoneLimit = input<number>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly colorSchemeClass = colorSchemeClass;
  protected readonly phoneHidden = phoneHidden;

  protected readonly i18n = useStoreI18n('components/PageSection/BlogPostsFeature', MESSAGES);
  protected readonly mark = useBuilderMark();
  private readonly localePath = useLocalePath();
  private readonly urls = useUrls();
  protected readonly coverPosition = useBlogCoverPosition();

  protected readonly items = computed(() =>
    this.posts().map((post) => ({
      id: post.id,
      title: extractTranslated(post, 'title', this.i18n.locale()) ?? '',
      image: post.mainImagePath,
      minutes: post.readingTime,
      level: post.level,
      to: this.localePath({ path: this.urls.blogPostUrl(post.id, post.slug) }),
    })),
  );
}
