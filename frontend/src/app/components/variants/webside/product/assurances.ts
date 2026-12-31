import { Component, input } from '@angular/core';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductAssuranceLine } from '@app/components/product/assurance-line';
import type { ProductAssuranceRow } from '@app/composables/use-product-assurances';

/**
 * Webside's purchase assurances under the buy button: the rows
 * `useProductAssurances` built, in a dark-blue rounded box with a divider
 * between rows; a row's estimated date and its ways to pay sit under its text.
 */
@Component({
  selector: 'app-webside-product-assurances',
  imports: [ImgWithFallback, ProductAssuranceLine, UiIcon, UiLink],
  host: { 'data-host': '' },
  templateUrl: './assurances.html',
})
export class WebsideProductAssurances {
  readonly rows = input.required<ProductAssuranceRow[]>();
  readonly label = input.required<string>();
}
