import { Component, computed, input } from '@angular/core';
import { ContextNode } from '@core/context';
import { useI18n, useLocalePath } from '@core/i18n';
import { UiBlogPost } from '@ui/blog-post/blog-post';
import { UiBlogPosts } from '@ui/blog-posts/blog-posts';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { BlogPost } from '@shared/openapi/types.gen';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBlogCoverPosition } from '@app/composables/use-blog-cover-position';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useElementHeading } from '@app/composables/use-element-heading';
import { useShopDate } from '@app/composables/use-shop-date';
import { useUrls } from '@app/composables/use-urls';
import { extractTranslated } from '@app/utils/translate';
import type { UiPart } from '@app/utils/ui-element';

/**
 * The `blog_posts` element: posts the page route read (`posts`, a data
 * setting), each a card of the UI library in the store's theme, by the room there is
 * and not by the screen. Its picture goes through Media Stream at the store's
 * crop, as every cover does.
 */
@Component({
  selector: 'app-page-section-element-blog-posts',
  imports: [ImgWithFallback, UiAttrs, UiBlogPost, UiBlogPosts, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './blog-posts.html',
})
export class PageSectionElementBlogPosts {
  readonly part = input.required<UiPart | undefined>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mark = useBuilderMark();
  private readonly i18n = useI18n();
  protected readonly localePath = useLocalePath();
  protected readonly urls = useUrls();
  protected readonly shopDate = useShopDate();
  protected readonly coverPosition = useBlogCoverPosition();
  protected readonly level = useElementHeading(() => false);
  protected readonly posts = computed(() => (this.part()?.posts as ResolvedQuery<BlogPost> | undefined)?.items ?? []);
  protected readonly variant = computed(() => this.part()?.variant as string | undefined);
  protected readonly rows = computed(() => this.part()?.orientation === 'vertical');
  protected readonly titleOf = (post: BlogPost) => extractTranslated(post, 'title', this.i18n.locale()) ?? '';

  protected readonly ui = computed(() => ({
    // In rows down to the width of a phone: half a desk has room for a picture and a title.
    root: this.rows() ? 'grid grid-cols-1 items-center gap-x-0 lg:grid-cols-1 @sm:grid-cols-[2fr_3fr]!' : 'h-full',
    header: this.rows() ? '@sm:aspect-auto @sm:h-full @sm:min-h-28' : '',
    body: 'p-4 sm:p-4 lg:px-4',
    title: 'text-base wrap-anywhere',
    date: 'text-toned',
  }));
}
