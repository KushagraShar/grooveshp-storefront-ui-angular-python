import { Component, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { PageSectionBand } from '@app/components/page-section/band';
import { ProductRecentlyViewed } from './recently-viewed';

/** The recently viewed products as the platform draws them: the rail in a band that carries the heading. */
@Component({
  selector: 'app-product-recently-viewed-band',
  imports: [PageSectionBand, ProductRecentlyViewed, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './recently-viewed-band.html',
})
export class ProductRecentlyViewedBand {
  readonly heading = input.required<string>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
}
