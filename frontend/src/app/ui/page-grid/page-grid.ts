import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/page-grid';

/** A grid of cards: one column on a phone, up to three on a desk. */
@Component({
  selector: 'ui-page-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="this.as()" [rootClass]="styles().base({ class: [ui()?.['base'], rootClass()] })" [rootAttrs]="rootAttrs()">
      @if (slotTemplates()?.['default']; as own) {
        <ng-container [ngTemplateOutlet]="own" />
      } @else {
        <ng-content />
      }
    </ui-primitive>
  `,
})
export class UiPageGrid {
  readonly as = input<ElementTag>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  /** The content of one drawn from code (`UiDynamic`), which has no tags to put it between, by the name `default`. */
  readonly slotTemplates = input<SlotMap>();

  protected readonly styles = componentTheme('pageGrid', theme);
}
