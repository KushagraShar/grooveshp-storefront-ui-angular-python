import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButton } from '../../app/ui/button/button';
import { UiSlot } from '../../app/ui/core/slot';
import { UiDrawer } from '../../app/ui/drawer/drawer';
import { showGallery } from './harness';

@Component({
  selector: 'gallery-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiDrawer, UiSlot],
  host: { 'data-host': '' },
  template: `
    <main class="min-h-[200vh] space-y-4 p-6">
      <ui-button label="Filters" [rootAttrs]="{ id: 'filters' }" (click)="open.set(true)" />
      <ui-drawer
        [(open)]="open" title="Filters" description="Narrow the list" [handle]="false" [close]="true" (afterLeave)="left.set(left() + 1)"
        [ui]="{ content: 'max-h-[92dvh]', container: 'min-h-0 gap-0 overflow-y-hidden p-0', header: 'border-b border-default py-3 ps-4 pe-2', body: 'min-h-0 overflow-y-auto p-4', footer: 'border-t border-default p-4' }"
      >
        <ng-template uiSlot="body"><div id="scrolled" class="h-[1500px]"><input id="field" class="border" /> Long</div></ng-template>
        <ng-template uiSlot="footer"><ui-button label="Show" [block]="true" /></ng-template>
      </ui-drawer>
      <ui-drawer title="With a handle"><ui-button label="Handle" [rootAttrs]="{ id: 'handled' }" />
        <ng-template uiSlot="body"><p id="words" class="h-60">Pull me</p></ng-template>
      </ui-drawer>
      <ui-drawer title="Own" description="Everything"><ui-button label="Content" [rootAttrs]="{ id: 'own' }" />
        <ng-template uiSlot="content"><p class="p-8">All mine</p></ng-template>
      </ui-drawer>
      <output id="log">open={{ open() }} left={{ left() }}</output>
    </main>
  `,
})
class DrawerPage {
  protected readonly open = signal(false);
  protected readonly left = signal(0);
}

showGallery(DrawerPage);
