import { Component, input } from '@angular/core';
import { UiSlot } from '@ui/core/slot';
import { PageBreadcrumb } from './breadcrumb';
import type { BreadcrumbTrailItem } from './breadcrumb';
import { PageTrail } from './trail';

/**
 * The crumbs over the page of a record (a product). Its heading is always its
 * own, so a hero above it is no reason to leave them out; a trail that long
 * has no room on a phone.
 */
@Component({
  selector: 'app-page-record-trail',
  imports: [PageBreadcrumb, PageTrail, UiSlot],
  host: { 'data-host': '' },
  template: `
    <app-page-trail [contained]="true" rootClass="pt-6 max-sm:hidden">
      <ng-template uiSlot="default">
        <app-page-breadcrumb [items]="trail()" />
      </ng-template>
    </app-page-trail>
  `,
})
export class PageRecordTrail {
  readonly trail = input.required<BreadcrumbTrailItem[]>();
}
