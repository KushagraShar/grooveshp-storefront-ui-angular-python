import { Component, input } from '@angular/core';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import type { ProductAssuranceRow } from '@app/composables/use-product-assurances';
import { ProductAssuranceLine } from './assurance-line';

/**
 * The product page's purchase assurances under the buy button: the rows
 * `useProductAssurances` built (delivery, payment, returns), one line each
 * with, where the row has them, the estimated date, a note and the ways to pay
 * under it. The rows and their wording are the composable's, so both designs
 * say the same things.
 */
@Component({
  selector: 'app-product-assurances',
  imports: [ImgWithFallback, ProductAssuranceLine, UiIcon, UiLink],
  host: { 'data-host': '' },
  templateUrl: './assurances.html',
})
export class ProductAssurances {
  readonly rows = input.required<ProductAssuranceRow[]>();
  readonly label = input.required<string>();
}
