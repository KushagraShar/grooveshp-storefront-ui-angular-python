import { Component, input } from '@angular/core';
import { UiPrimitive } from '@ui/core/primitive';
import { orDefault } from '@ui/core/theme';

/**
 * A listing's title and its one-line description.
 *
 * The title is optional because a store's own page layout can carry the
 * page heading instead (the products page's branded sections).
 */
@Component({
  selector: 'app-products-header',
  imports: [UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './header.html',
})
export class ProductsHeader {
  readonly title = input<string>();
  readonly description = input<string>();

  /** `h2` where another part of the page has its h1 (`anchorHeading`). */
  readonly level = input<'h1' | 'h2', 'h1' | 'h2' | undefined>('h1', { transform: orDefault<'h1' | 'h2'>('h1') });
}
