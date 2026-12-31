import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiPageGrid } from '@ui/page-grid/page-grid';
import { PageSectionProductsCategoryTile } from '@app/components/page-section/products-category-tile';
import { ProductCard } from '@app/components/product/card';
import { phoneHidden } from '@app/utils/phone-limit';
import type { ProductGridPartInput } from '@app/utils/variant-registry';

/** The products of a band as the platform's grid: two columns on a phone, four on a desk, closed by the categories' tile when the band lists them. */
@Component({
  selector: 'app-products-band-grid',
  imports: [ProductCard, UiDynamic, UiPageGrid],
  host: { 'data-host': '' },
  templateUrl: './band-grid.html',
})
export class ProductsBandGrid {
  readonly items = input.required<ProductGridPartInput['items']>();
  readonly showAddToCart = input.required<ProductGridPartInput['showAddToCart']>();

  /** How many products a phone shows: `phoneHidden(phoneLimit, index)` marks the rest. */
  readonly phoneLimit = input<ProductGridPartInput['phoneLimit']>();

  /** The categories the grid's last tile lists (`PageSection/ProductsCategoryTile`); none, no tile. */
  readonly categories = input.required<ProductGridPartInput['categories']>();

  readonly tile = input.required<ProductGridPartInput['tile']>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly phoneHidden = phoneHidden;
  protected readonly PageSectionProductsCategoryTile = PageSectionProductsCategoryTile;
  protected readonly cx = cx;
}
