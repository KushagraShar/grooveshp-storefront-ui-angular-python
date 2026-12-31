import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/page-list';

/** Items one under another, with a line between them when `divide` is on. */
@Component({
  selector: 'ui-page-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="this.as()" [rootClass]="styles().base({ class: [ui()?.['base'], rootClass()] })" [rootAttrs]="{ role: 'list', ...rootAttrs() }">
      @if (slotTemplates()?.['default']; as own) {
        <ng-container [ngTemplateOutlet]="own" />
      } @else {
        <ng-content />
      }
    </ui-primitive>
  `,
})
export class UiPageList {
  readonly as = input<ElementTag>();
  readonly divide = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  /** The content of one drawn from code (`UiDynamic`), which has no tags to put it between, by the name `default`. */
  readonly slotTemplates = input<SlotMap>();

  protected readonly styles = componentTheme('pageList', theme, () => ({ divide: this.divide() }));
}
