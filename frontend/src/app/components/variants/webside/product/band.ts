import { Component, input } from '@angular/core';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';

/** The measure webside's product page keeps, for each of its sections. */
@Component({
  selector: 'app-webside-product-band',
  imports: [UiContainer],
  host: { 'data-host': '' },
  template: `
    <ui-container [rootClass]="rootClass()" [rootAttrs]="rootAttrs()">
      <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
        <ng-content />
      </div>
    </ui-container>
  `,
})
export class WebsideProductBand {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
}
