import { booleanAttribute, Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { BlogPost } from '@shared/openapi/types.gen';
import type { SectionColorScheme } from '@shared/types/builder';
import type { ResolvedQuery } from '@shared/types/builder-data';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useDesignPart } from '@app/composables/use-design-part';
import { PageSectionBlogPosts } from './blog-posts';

/**
 * `blog_posts_list`: the band of posts (`PageSection/BlogPosts`) with its cards
 * drawn by the design (`blog_post_list`, `resolvePart`): the platform's teaser
 * unless the design has cards of its own, as webside does. The magazine look
 * draws its season cards in every design.
 */
@Component({
  selector: 'app-page-section-blog-posts-list',
  imports: [PageSectionBlogPosts, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './blog-posts-list.html',
})
export class PageSectionBlogPostsList {
  readonly heading = input<string>();
  readonly subheading = input<string>();
  readonly seeAllButton = input<ButtonElementProps>();
  readonly surface = input<'default' | 'muted'>();
  readonly colorScheme = input<SectionColorScheme>();
  readonly posts = input.required<ResolvedQuery<BlogPost, DataDescriptor<'blogPost'>>>();
  readonly loadMore = input(false, { transform: booleanAttribute });
  readonly look = input<'magazine'>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly list = useDesignPart('blog_post_list');
}
