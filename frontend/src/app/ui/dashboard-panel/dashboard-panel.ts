import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, contentChildren, input } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/dashboard-panel';

/** The part of a `ui-dashboard-group` that takes the room its sidebars leave. Slots: `header`, `body` and `footer`. */
@Component({
  selector: 'ui-dashboard-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs],
  host: { 'data-host': '' },
  template: `
    <div
      data-slot="root"
      data-dragging="false"
      [id]="'dashboard-panel-' + id()"
      [class]="styles().root({ class: [ui()?.['root'], rootClass()] })"
      [uiAttrs]="rootAttrs()"
    >
      <ng-container [ngTemplateOutlet]="slots()['header'] ?? null" />
      <div data-slot="body" [class]="styles().body({ class: ui()?.['body'] })"><ng-container [ngTemplateOutlet]="slots()['body'] ?? null" /></div>
      <ng-container [ngTemplateOutlet]="slots()['footer'] ?? null" />
    </div>
  `,
})
export class UiDashboardPanel {
  readonly id = input.required<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly styles = componentTheme('dashboardPanel', theme, () => ({ size: false }));
}
