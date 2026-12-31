import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import type { ProductCategory } from '@shared/openapi/types.gen';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { categoryMenuEntry } from '@app/utils/category-tree';
import type { CategoryTileTexts } from '@app/utils/product-rail';
import { pathLocation } from '@app/utils/route';
import { MESSAGES } from './products-category-tile.i18n';

type Props = {
  categories: readonly ProductCategory[];
} & CategoryTileTexts;

/**
 * The last tile of a product grid that also lists the store's categories
 * (`products_grid`'s `categories`): a dashed tile in the grid's own cell,
 * "find what you are after by category", each category a link with how many
 * products it holds, and a link to the whole shop. A desk's tile: on a phone
 * the band's own button leads to the shop, so the tile is not drawn there.
 *
 * Its three texts are `products_grid`'s settings (`categoryTileEyebrow`,
 * `categoryTileTitle`, `categoryTileLinkLabel`); one left out is the tile's
 * own wording.
 *
 * Renders nothing without a category. Every colour is a token, so it follows
 * a band forced light or dark in every design.
 */
@Component({
  selector: 'app-page-section-products-category-tile',
  imports: [LinkTo, UiAttrs, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './products-category-tile.html',
})
export class PageSectionProductsCategoryTile {
  readonly categories = input.required<Props['categories']>();
  readonly eyebrow = input<Props['eyebrow']>();
  readonly title = input<Props['title']>();
  readonly linkLabel = input<Props['linkLabel']>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly pathLocation = pathLocation;

  protected readonly i18n = useStoreI18n('components/PageSection/ProductsCategoryTile', MESSAGES);
  protected readonly mark = useBuilderMark();
  protected readonly localePath = useLocalePath();
  protected readonly entries = computed(() =>
    this.categories().map((category) => categoryMenuEntry(category, this.i18n.locale())),
  );
}
