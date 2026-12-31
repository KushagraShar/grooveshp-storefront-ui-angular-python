import { Component, input } from '@angular/core';
import { hasChanged } from '@core/reactivity';
import type { ClassValue } from '@ui/core/tv';
import { WebsideProductSuggestions } from './suggestions';

/**
 * webside's strip of suggested products. Server-rendered from the backend's
 * cached payload (`/api/recommendations`), hydrated on scroll so the
 * impression is reported only when the strip is actually seen.
 */
@Component({
  selector: 'app-webside-product-suggestion-strip',
  imports: [WebsideProductSuggestions],
  host: { 'data-host': '' },
  template: `
    @defer (on immediate; hydrate on viewport; hydrate when changed()) {
      <app-webside-product-suggestions [surface]="surface()" [seedId]="seedId()" [rootClass]="rootClass()" />
    }
  `,
})
export class WebsideProductSuggestionStrip {
  readonly surface = input.required<'pdp' | 'out_of_stock'>();
  readonly seedId = input.required<number>();
  readonly rootClass = input<ClassValue>();

  protected readonly changed = hasChanged(this.surface, this.seedId);
}
