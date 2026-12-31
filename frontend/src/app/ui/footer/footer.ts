import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, contentChildren, input } from '@angular/core';
import { UiContainer } from '../container/container';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/footer';

/** The foot of the page: a row of three places, and a band over and under it (`top`, `bottom`). */
@Component({
  selector: 'ui-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiContainer, UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <ui-primitive [as]="this.as()" [rootClass]="styles().root({ class: [ui()?.['root'], rootClass()] })" [rootAttrs]="{ 'data-slot': 'root', ...rootAttrs() }">
      @if (slots()['top']; as own) {
        <div data-slot="top" [class]="styles().top({ class: ui()?.['top'] })"><ng-container [ngTemplateOutlet]="own" /></div>
      }
      <ui-container [rootClass]="styles().container({ class: ui()?.['container'] })" [rootAttrs]="{ 'data-slot': 'container' }">
        <div data-slot="right" [class]="styles().right({ class: ui()?.['right'] })"><ng-container [ngTemplateOutlet]="slots()['right'] ?? null" /></div>
        <div data-slot="center" [class]="styles().center({ class: ui()?.['center'] })"><ng-content /><ng-container [ngTemplateOutlet]="slots()['default']" /></div>
        <div data-slot="left" [class]="styles().left({ class: ui()?.['left'] })"><ng-container [ngTemplateOutlet]="slots()['left'] ?? null" /></div>
      </ui-container>
      @if (slots()['bottom']; as own) {
        <div data-slot="bottom" [class]="styles().bottom({ class: ui()?.['bottom'] })"><ng-container [ngTemplateOutlet]="own" /></div>
      }
    </ui-primitive>
  `,
})
export class UiFooter {
  readonly as = input('footer', { transform: orDefault<ElementTag>('footer') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly styles = componentTheme('footer', theme);
}
