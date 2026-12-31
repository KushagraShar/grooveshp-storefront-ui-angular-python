import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, contentChildren, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { BlogPost } from '@shared/openapi/types.gen';
import type { SectionColorScheme } from '@shared/types/builder';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { BlogRail } from '@app/components/blog/rail';
import { BlogRailMagazine } from '@app/components/blog/rail-magazine';
import { useBlogCategoryNames } from '@app/composables/use-blog-category-names';
import { useBlogPostsLoadMore } from '@app/composables/use-blog-posts-load-more';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useLinkTo } from '@app/composables/use-link-to';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { PageSectionBand } from './band';
import { PageSectionBlogPostsFeature } from './blog-posts-feature';
import { PageSectionBlogPostsLoadMore } from './blog-posts-load-more';
import { MESSAGES } from './blog-posts.i18n';

/**
 * The store's writing, as a band on another page.
 *
 * Serves both `blog_posts_grid` and `blog_posts_list`: on a page of
 * stacked bands the two are the same thing drawn from the same list. The
 * paginated, ordering-aware list lives at `/blog`, where the route query it
 * reads actually belongs — mounted mid-homepage it bound the page's `?page=`
 * to a rail nobody was paging.
 *
 * The posts arrive read (`posts`, a data setting the page route resolved).
 * Renders nothing when nothing is published: a homepage must not carry a
 * heading over an empty state.
 */
@Component({
  selector: 'app-page-section-blog-posts',
  imports: [
    BlogRail,
    BlogRailMagazine,
    NgTemplateOutlet,
    PageSectionBand,
    PageSectionBlogPostsFeature,
    PageSectionBlogPostsLoadMore,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './blog-posts.html',
})
export class PageSectionBlogPosts {
  /** The operator's section title; `heading` wins when both are set. */
  readonly title = input<string>();

  readonly eyebrow = input<string>();
  readonly heading = input<string>();
  readonly subheading = input<string>();

  /** The "see all" `button` part (`static`); hidden, none. */
  readonly seeAllButton = input<ButtonElementProps>();

  readonly surface = input<'default' | 'muted'>();
  readonly colorScheme = input<SectionColorScheme>();

  /** What the band lists: the posts, and the rule or hand-picked list they came from. */
  readonly posts = input.required<ResolvedQuery<BlogPost, DataDescriptor<'blogPost'>>>();

  /** `blog_posts_list`'s setting: a button reads the next posts of the same list below these. */
  readonly loadMore = input(false, { transform: booleanAttribute });

  /** `blog_posts_grid`'s setting: on a phone, the row to swipe (empty) or a list of compact rows. */
  readonly phoneLayout = input<'list'>();

  /** `blog_posts_grid`'s setting: how many of the posts a phone shows, the first ones. */
  readonly phoneLimit = input<number>();

  /** `blog_posts_grid`'s setting: one feature card (`PageSection/BlogPostsFeature`) instead of the band. */
  readonly layout = input<'feature'>();

  /** The feature card's icon. */
  readonly icon = input<string>();

  /** The band's look: bold (`PageSection/BandBold`, `Blog/RailBold`; `blog_posts_grid` only) or magazine (`PageSection/BandMagazine`, `Blog/RailMagazine`). */
  readonly look = input<'bold' | 'magazine'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly BAND_TEXTS = BAND_TEXTS;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/PageSection/BlogPosts', MESSAGES);
    const localePath = useLocalePath();
    const linkTo = useLinkTo();
    const buttonElement = useButtonElement();
    // The name of each post's category is the store's own list of categories:
    // one shared read for every band and page that shows one.
    const categories = await useBlogCategoryNames();
    const categoryName = categories.name;
    /**
     * Where "see all" goes when the operator gave no link: the page of the ONE
     * category the rule lists, at its current slug, as a products band keeps its
     * in-stock rule; the blog when the rule names no single category (or that
     * category is not in the store's list any more).
     */
    const allPostsLink = computed(() => {
      const descriptor = this.posts().descriptor;
      const path =
        descriptor.mode === 'filter' && descriptor.category !== undefined
          ? categories.path(descriptor.category)
          : undefined;
      return path ? linkTo(path) : localePath('blog');
    });
    /**
     * "See all", the `seeAllButton` part: left empty, all posts, where
     * `allPostsLink` goes. The feature card draws it as its own button, neutral and
     * solid at the largest size; the band in its heading row.
     */
    const seeAll = computed(() =>
      buttonElement(
        this.seeAllButton(),
        this.layout() === 'feature'
          ? { color: 'neutral', variant: 'solid', size: 'xl' }
          : bandButtonLook(this.surface(), this.look()),
        { label: t('all_posts'), to: allPostsLink() },
      ),
    );
    const {
      items,
      hasMore,
      loading,
      added,
      loadMore: loadNext,
    } = scope(() =>
      useBlogPostsLoadMore({
        posts: () => this.posts(),
        enabled: () => this.loadMore() === true,
        errorTitle: () => t('load_error'),
      }),
    );
    return { t, categoryName, seeAll, items, hasMore, loading, added, loadNext };
  });
}
