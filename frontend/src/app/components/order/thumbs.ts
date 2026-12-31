import { Component, computed, input } from '@angular/core';
import type { OrderItemDetail } from '@shared/openapi/types.gen';
import { ImgWithFallback } from '@app/components/img-with-fallback';

const SHOWN = 3;

/**
 * An order's products as overlapping thumbnails, the first three, with
 * a "+N" for the rest — the orders list and the overview's latest-order
 * card. Decorative: the row around it names the order, so the images
 * carry empty alt text.
 */
@Component({
  selector: 'app-order-thumbs',
  imports: [ImgWithFallback],
  host: { 'data-host': '' },
  templateUrl: './thumbs.html',
})
export class OrderThumbs {
  readonly items = input.required<OrderItemDetail[]>();

  protected readonly shown = computed(() => this.items().slice(0, SHOWN));
  protected readonly rest = computed(() => Math.max(0, this.items().length - SHOWN));
}
