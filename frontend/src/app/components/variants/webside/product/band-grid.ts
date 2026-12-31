import { Component, input } from '@angular/core';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { PageSectionProductsCategoryTile } from '@app/components/page-section/products-category-tile';
import { phoneHidden } from '@app/utils/phone-limit';
import type { ProductGridPartInput } from '@app/utils/variant-registry';
import { WebsideProductCard } from './card';

/**
 * The products of a band in webside's own cards (`product_grid`, `resolvePart`):
 * two columns 12px apart on a phone, where the card draws itself compactly (its
 * container is narrow: `components/variants/webside/product/card.ts`); from `sm` up as many 260px columns as
 * fit, 24px apart: four at 1440 in the store's measure.
 */
@Component({
  selector: 'app-webside-product-band-grid',
  imports: [UiAttrs, UiDynamic, WebsideProductCard],
  host: { 'data-host': '' },
  templateUrl: './band-grid.html',
})
export class WebsideProductBandGrid {
  readonly items = input.required<ProductGridPartInput['items']>();
  readonly showAddToCart = input.required<ProductGridPartInput['showAddToCart']>();

  /** How many products a phone shows: `phoneHidden(phoneLimit, index)` marks the rest. */
  readonly phoneLimit = input<ProductGridPartInput['phoneLimit']>();

  /** The categories the grid's last tile lists (`PageSection/ProductsCategoryTile`); none, no tile. */
  readonly categories = input.required<ProductGridPartInput['categories']>();

  readonly tile = input.required<ProductGridPartInput['tile']>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly phoneHidden = phoneHidden;
  protected readonly PageSectionProductsCategoryTile = PageSectionProductsCategoryTile;
}
