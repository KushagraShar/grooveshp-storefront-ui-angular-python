import { Component, computed, input } from '@angular/core';
import { inputsOf, setup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import type { DataDescriptor } from '@shared/builder/data-sources';
import type { BlogCategory } from '@shared/openapi/types.gen';
import type { ResolvedQuery } from '@shared/types/builder-data';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useBlogCategoryTiles } from '@app/composables/use-blog-category-tiles';
import { useButtonElement } from '@app/composables/use-button-element';
import type { ButtonElementProps } from '@app/composables/use-button-element';
import { bandButtonLook } from '@app/utils/band-button';
import { BAND_TEXTS } from '@app/utils/band-texts';
import { PageSectionBandBold } from './band-bold';

/**
 * The blog's categories as tiles in their bold look (`blog_categories` with
 * `layout: 'tiles'` and `look: 'bold'`, every design): the same tiles as
 * `PageSection/BlogCategoryTiles` (`useBlogCategoryTiles`), each one link with
 * the icon on an accent tint BESIDE the name and the count at every width
 * (36px on a phone, 44px from `sm`), a chevron on a desk; as many 280px
 * columns as fit on a desk, two on a phone. The band is the bold one
 * (`PageSection/BandBold`), and on a phone it shows neither the sub-line nor
 * the link.
 */
@Component({
  selector: 'app-page-section-blog-category-tiles-bold',
  imports: [ImgWithFallback, LinkTo, PageSectionBandBold, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './blog-category-tiles-bold.html',
})
export class PageSectionBlogCategoryTilesBold {
  readonly eyebrow = input<string>();
  readonly title = input<string>();
  readonly subheading = input<string>();

  /** The "see all" `button` part (`PageSection/BlogCategoryTiles`). */
  readonly seeAllButton = input<ButtonElementProps>();

  readonly categories = input.required<ResolvedQuery<BlogCategory, DataDescriptor<'blogCategory'>>>();

  /** Always `bold` here: the setting that chose this look. */
  readonly look = input<'bold'>();

  /**
   * The section's own texts (its `useStoreI18n` namespace), so a store's
   * edited wording follows when it switches look.
   */
  readonly texts = input.required<(key: string, named?: Record<string, unknown>, plural?: number) => string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly BAND_TEXTS = BAND_TEXTS;

  protected readonly vm = setup(() => {
    const buttonElement = useButtonElement();
    const { tiles, seeAllPart } = useBlogCategoryTiles(
      inputsOf({
        eyebrow: this.eyebrow,
        title: this.title,
        subheading: this.subheading,
        seeAllButton: this.seeAllButton,
        categories: this.categories,
        look: this.look,
        texts: this.texts,
      }),
      (count) => this.texts()('posts', { count }, count),
    );
    const seeAll = computed(() => buttonElement(seeAllPart(), bandButtonLook(undefined, 'bold')));
    return { tiles, seeAll };
  });
}
