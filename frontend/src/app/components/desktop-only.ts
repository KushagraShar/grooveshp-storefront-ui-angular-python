import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { useDevice } from '@app/composables/use-device';

@Component({
  selector: 'app-desktop-only',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <ng-template #content>
      <ng-content />
    </ng-template>
    @if (device.isDesktop()) {
      <div>
        <ng-container [ngTemplateOutlet]="defaultSlot()" />
      </div>
    }
  `,
})
export class DesktopOnly {
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);
  protected readonly device = useDevice();
}
