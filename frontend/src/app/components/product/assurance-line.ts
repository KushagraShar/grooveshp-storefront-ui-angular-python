import { Component, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import type { ShippingLineRoom } from '@app/composables/use-product-assurances';

/**
 * One line of the product page's assurances. Its shipping line is told to
 * everyone by the server and to a shopper with a cart in the cart's own words,
 * once the browser has it: with `room`, the line is as tall from the first
 * paint as the tallest of the two, so nothing under it moves. The two are drawn
 * by CSS and unseen, so neither a reader nor a search engine meets them.
 */
@Component({
  selector: 'app-product-assurance-line',
  host: { 'data-host': '' },
  templateUrl: './assurance-line.html',
})
export class ProductAssuranceLine {
  readonly text = input.required<string>();
  readonly room = input<ShippingLineRoom>();
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
}
