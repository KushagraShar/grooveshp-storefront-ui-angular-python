import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButton } from '../../app/ui/button/button';
import { UiCollapsible } from '../../app/ui/collapsible/collapsible';
import { UiSlot } from '../../app/ui/core/slot';
import { UiModal } from '../../app/ui/modal/modal';
import { UiPopover } from '../../app/ui/popover/popover';
import { UiTooltip } from '../../app/ui/tooltip/tooltip';
import { showGallery } from './harness';

@Component({
  selector: 'gallery-popovers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton, UiCollapsible, UiModal, UiPopover, UiSlot, UiTooltip],
  host: { 'data-host': '' },
  template: `
    <main class="min-h-[200vh] space-y-10 p-6 pt-24">
      <div class="flex flex-wrap gap-2">
        <ui-popover [arrow]="true"><ui-button label="Popover" [rootAttrs]="{ id: 'popover' }" />
          <ng-template uiSlot="content" let-close="close">
            <div class="w-64 p-4">Words <input id="inside" class="border" /><ui-button label="Close" [rootAttrs]="{ id: 'close' }" (click)="close()" /></div>
          </ng-template>
        </ui-popover>
        <ui-popover [(open)]="open" [content]="{ align: 'end', sideOffset: 8 }" [ui]="{ content: 'w-80' }">
          <ui-button label="End" [rootAttrs]="{ id: 'end' }" />
          <ng-template uiSlot="content"><p class="p-4">At the end of its button</p></ng-template>
        </ui-popover>
        @for (side of sides; track side) {
          <ui-popover [arrow]="true" [content]="{ side, align: 'start' }"><ui-button [label]="side" [rootAttrs]="{ id: side }" />
            <ng-template uiSlot="content"><p class="p-4">{{ side }}</p></ng-template>
          </ui-popover>
        }
        <ui-modal title="With a popover">
          <ui-button label="In a modal" [rootAttrs]="{ id: 'modal' }" />
          <ng-template uiSlot="body">
            <ui-popover><ui-button label="Inner" [rootAttrs]="{ id: 'inner' }" /><ng-template uiSlot="content"><a href="#x" id="inner-link" class="block p-4">A link</a></ng-template></ui-popover>
          </ng-template>
        </ui-modal>
        <ui-popover [open]="held()" (openChange)="asked.set(asked() + 1)"><ui-button label="Refused" [rootAttrs]="{ id: 'refused' }" /><ng-template uiSlot="content">never</ng-template></ui-popover>
      </div>
      <div class="flex gap-2">
        <ui-tooltip text="Πλήρης οθόνη" [kbds]="['meta', 'k']" [arrow]="true"><ui-button label="Tooltip" [rootAttrs]="{ id: 'tip' }" /></ui-tooltip>
        <ui-tooltip text="Second" rootClass="absolute left-80 text-red-500"><ui-button label="Second" [rootAttrs]="{ id: 'tip2' }" /></ui-tooltip>
        <ui-tooltip><ui-button label="No words" [rootAttrs]="{ id: 'tip3' }" /></ui-tooltip>
        <ui-tooltip text="On a popover"><ui-popover><ui-button label="Both" [rootAttrs]="{ id: 'both' }" /><ng-template uiSlot="content"><p class="p-4">Both</p></ng-template></ui-popover></ui-tooltip>
      </div>
      <ui-collapsible rootClass="flex flex-col gap-2" [defaultOpen]="true">
        <ui-button label="More" [rootAttrs]="{ id: 'more' }" />
        <ng-template uiSlot="content"><p id="held" class="h-24">What it holds</p></ng-template>
      </ui-collapsible>
      <ui-collapsible [unmountOnHide]="false">
        <ui-button label="Kept" [rootAttrs]="{ id: 'kept' }" />
        <ng-template uiSlot="content"><p id="kept-held">Found by the browser</p></ng-template>
      </ui-collapsible>
      <output id="log">open={{ open() }} asked={{ asked() }}</output>
    </main>
  `,
})
class PopoversPage {
  protected readonly sides = ['top', 'right', 'left'] as const;
  protected readonly open = signal(false);
  protected readonly held = signal(false);
  protected readonly asked = signal(0);
}

showGallery(PopoversPage);
