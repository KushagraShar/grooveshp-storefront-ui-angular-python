import { Component, computed, input } from '@angular/core';
import { inputsOf, setup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiPageCard } from '@ui/page-card/page-card';
import { UiPageGrid } from '@ui/page-grid/page-grid';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { BlogCategory } from '@shared/openapi/types.gen';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBlogCategoryTiles } from '@app/composables/use-blog-category-tiles';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { PageSectionBand } from './band';
import { PageSectionBlogCategoryTilesBold } from './blog-category-tiles-bold';
import { MESSAGES } from './blog-category-tiles.i18n';

/**
 * The blog's categories as tiles, the `tiles` layout of `blog_categories`
 * in every design: each category's icon (`BlogCategory.icon`, else its
 * picture, the rail's rule), its whole name and how many posts it holds,
 * linking where the rail's buttons link. Two columns on a phone, four on a
 * desk; the heading, sub-line and call to action are the band's.
 *
 * Renders nothing when the blog has no categories yet, as the rail does.
 *
 * `look: 'bold'` is `PageSection/BlogCategoryTilesBold`, the same tiles
 * (`useBlogCategoryTiles`) drawn the bold way.
 */
@Component({
  selector: 'app-page-section-blog-category-tiles',
  imports: [ImgWithFallback, PageSectionBand, PageSectionBlogCategoryTilesBold, UiPageCard, UiPageGrid, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './blog-category-tiles.html',
})
export class PageSectionBlogCategoryTiles {
  readonly eyebrow = input<string>();
  readonly title = input<string>();
  readonly subheading = input<string>();

  /** The "see all" `button` part: drawn with both its label and its link, `{count}` in its label read as the posts' total. */
  readonly seeAllButton = input<ButtonElementProps>();

  readonly categories = input.required<ResolvedQuery<BlogCategory, DataDescriptor<'blogCategory'>>>();

  /** `bold`: the bold look (`PageSection/BlogCategoryTilesBold`). */
  readonly look = input<'bold'>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_TEXTS = BAND_TEXTS;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/PageSection/BlogCategoryTiles', MESSAGES);
    const buttonElement = useButtonElement();
    const { tiles, seeAllPart } = useBlogCategoryTiles(
      inputsOf({
        eyebrow: this.eyebrow,
        title: this.title,
        subheading: this.subheading,
        seeAllButton: this.seeAllButton,
        categories: this.categories,
        look: this.look,
      }),
      (count) => t('posts', { count }, count),
    );
    const seeAll = computed(() => buttonElement(seeAllPart(), bandButtonLook(undefined)));
    /** This component's texts, for its bold look (`PageSection/BlogCategoryTilesBold`). */
    const texts = (key: string, named: Record<string, unknown> = {}, plural?: number) =>
      plural === undefined ? t(key, named) : t(key, named, plural);
    return { tiles, seeAll, texts };
  });
}
