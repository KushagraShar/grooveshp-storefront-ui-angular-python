import { Component, input } from '@angular/core';
import { PageSectionOpenSlot } from '@app/components/page-section/open-slot';
import type { ElementGroupProps } from '@app/utils/element-types';

/**
 * What the store put in the open slot under the cart's lines
 * (`cart_main`'s `static`), after the one element it stands around. Without
 * any it is that element itself, with no mark of its own in the page: a cart
 * nobody saved is what it was.
 */
@Component({
  selector: 'app-cart-extras',
  imports: [PageSectionOpenSlot],
  host: { 'data-host': '' },
  template: `
    <ng-content />
    @if (group(); as group) {
      <app-page-section-open-slot [group]="group" />
    }
  `,
})
export class CartExtras {
  readonly group = input<ElementGroupProps>();
}
