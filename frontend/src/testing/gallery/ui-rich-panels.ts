import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButton } from '../../app/ui/button/button';
import { UiChart } from '../../app/ui/chart/chart';
import { UiContentToc } from '../../app/ui/content-toc/content-toc';
import { UiSlot } from '../../app/ui/core/slot';
import { UiDashboardGroup } from '../../app/ui/dashboard-group/dashboard-group';
import { UiDashboardPanel } from '../../app/ui/dashboard-panel/dashboard-panel';
import { UiDashboardSidebar } from '../../app/ui/dashboard-sidebar/dashboard-sidebar';
import { showGallery } from './harness';

const SALES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((month, i) => ({ month, web: 20 + i * 7 + (i % 2) * 9, shop: 45 - i * 4 }));
const SECTIONS = ['One', 'Two', 'Three', 'Four'];

/** The page builder's frame around a page with charts and a list of its headings. */
@Component({
  selector: 'gallery-panels',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiChart, UiContentToc, UiDashboardGroup, UiDashboardPanel, UiDashboardSidebar, UiSlot],
  host: { 'data-host': '' },
  template: `
    <ui-dashboard-group>
      <ui-dashboard-sidebar id="left" [(open)]="open" [resizable]="true" [minSize]="200" [maxSize]="480" [defaultSize]="288">
        <ng-template uiSlot="header">Sections</ng-template>
        <ng-template uiSlot="default"><p id="pane">Left pane</p></ng-template>
        <ng-template uiSlot="footer">Foot</ng-template>
      </ui-dashboard-sidebar>
      <ui-dashboard-panel id="main">
        <ng-template uiSlot="header"><ui-button label="Menu" [rootAttrs]="{ id: 'menu' }" rootClass="m-2" (click)="open.set(true)" /></ng-template>
        <ng-template uiSlot="body">
          <div class="grid grid-cols-2 gap-6">
            @for (type of types; track type) {
              <ui-chart
                [type]="type" [data]="sales" index="month" [categories]="type === 'donut' ? ['web'] : ['web', { key: 'shop', label: 'In the shop' }]"
                [legend]="true" [height]="220" [ariaLabel]="type" [rootAttrs]="{ id: type }"
              />
            }
          </div>
          <div class="grid grid-cols-[13rem_1fr] gap-10">
            <aside><ui-content-toc [links]="links" color="neutral" [highlight]="true" highlightColor="secondary" /></aside>
            <div>
              @for (section of sections; track section) { <h2 class="text-2xl" [id]="section">{{ section }}</h2><p class="h-[400px]">Text</p> }
            </div>
          </div>
        </ng-template>
      </ui-dashboard-panel>
    </ui-dashboard-group>
  `,
})
class PanelsPage {
  protected readonly open = signal(false);
  protected readonly types = ['line', 'area', 'bar', 'donut'] as const;
  protected readonly sales = SALES;
  protected readonly sections = SECTIONS;
  protected readonly links = [
    { id: 'One', depth: 2, text: 'One', children: [{ id: 'Two', depth: 3, text: 'Two' }] },
    { id: 'Three', depth: 2, text: 'Three' },
    { id: 'Four', depth: 2, text: 'Four' },
  ];
}

showGallery(PanelsPage);
