import { Component, computed, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { BlogCategory } from '@shared/openapi/types.gen';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useDesignPart } from '@app/composables/use-design-part';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { PageSectionBand } from './band';
import { PageSectionBlogCategoryTiles } from './blog-category-tiles';

/**
 * The blog's categories as a rail (`slider`, the default) or as tiles
 * (`PageSection/BlogCategoryTiles`, which every design draws). The rail is the
 * design's (`blog_category_slider`, `resolvePart`).
 *
 * The categories arrive read (`categories`, a data setting the page route
 * resolved). Renders nothing when the blog has no categories yet: a band
 * that paints its padding around an empty rail is 80px of blank page, and
 * on the demo store this section is FIRST, so a store with no posts opened
 * on it. The band is what decides; the rail renders what it is handed.
 */
@Component({
  selector: 'app-page-section-blog-categories',
  imports: [PageSectionBand, PageSectionBlogCategoryTiles, UiDynamic, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './blog-categories.html',
})
export class PageSectionBlogCategories {
  /** The operator's section title, from the section row itself. */
  readonly eyebrow = input<string>();

  readonly title = input<string>();
  readonly subheading = input<string>();

  /** The "see all" `button` part (`static`): drawn with both its label and its link. */
  readonly seeAllButton = input<ButtonElementProps>();

  readonly layout = input<'slider' | 'tiles', 'slider' | 'tiles' | undefined>('slider', {
    transform: orDefault<'slider' | 'tiles'>('slider'),
  });

  /** `bold`: the tiles' bold look (`PageSection/BlogCategoryTilesBold`). */
  readonly look = input<'bold'>();

  readonly categories = input.required<ResolvedQuery<BlogCategory, DataDescriptor<'blogCategory'>>>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_TEXTS = BAND_TEXTS;

  private readonly buttonElement = useButtonElement();
  protected readonly slider = useDesignPart('blog_category_slider');

  /** "See all", the `seeAllButton` part: the band gives it no wording or link of its own. */
  protected readonly seeAll = computed(() => this.buttonElement(this.seeAllButton(), bandButtonLook(undefined)));
}
