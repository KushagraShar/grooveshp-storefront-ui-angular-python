import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { useDevice } from '@app/composables/use-device';

@Component({
  selector: 'app-mobile-or-tablet-only',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <ng-template #content>
      <ng-content />
    </ng-template>
    @if (device.isMobileOrTablet()) {
      <ng-container [ngTemplateOutlet]="defaultSlot()" />
    }
  `,
})
export class MobileOrTabletOnly {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);
  protected readonly device = useDevice();
}
