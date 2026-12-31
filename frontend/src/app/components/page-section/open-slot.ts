import { Component, input } from '@angular/core';
import { UiSuspense } from '@core/suspense';
import { UiSlot } from '@ui/core/slot';
import type { ElementGroupProps } from '@app/utils/element-types';
import { PageSectionOpenSlotElements } from './open-slot-elements';

/**
 * The open slot of a page's anchor, where a merchant put elements of their own.
 * It waits for its scripts alone: each element is loaded by itself, and without
 * a `ui-suspense` of its own the page it stands on is not live, or not even opened
 * from a link, before the last of them has come. One that never comes would leave
 * a product and a cart that nobody could buy from. What the server drew stays
 * until then; a page opened from a link has the elements when they come.
 */
@Component({
  selector: 'app-page-section-open-slot',
  imports: [PageSectionOpenSlotElements, UiSlot, UiSuspense],
  host: { 'data-host': '' },
  template: `
    <ui-suspense>
      <ng-template uiSlot="default">
        @defer (on immediate; hydrate on interaction; hydrate when true) {
          <app-page-section-open-slot-elements [group]="group()" />
        }
      </ng-template>
    </ui-suspense>
  `,
})
export class PageSectionOpenSlot {
  readonly group = input.required<ElementGroupProps>();
}
