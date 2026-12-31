import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DOCUMENT, TemplateRef, computed, contentChildren, inject, input, viewChild } from '@angular/core';
import { onMounted } from '@core/lifecycle';
import type { RootAttrs } from '../core/attrs';
import { defaultSlot } from '../core/default-slot';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/kbd';
import { KBD_KEYS, PLATFORM_KEYS, isMac } from './kbd-keys';

/**
 * A key of the keyboard. `meta`, `ctrl` and `alt` are named as the visitor's own keyboard has them: both names are
 * drawn, and the class `ui-macos` on `<html>` picks one, so the server need not know the machine.
 */
@Component({
  selector: 'ui-kbd',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <ng-template #content><ng-content /></ng-template>
    <ui-primitive [as]="this.as()" [rootClass]="classes()" [rootAttrs]="rootAttrs()">
      @if (defaultSlot(); as own) {
        <ng-container [ngTemplateOutlet]="own" />
      } @else if (platformKey(); as key) {
        <span class="hidden in-[.ui-macos]:inline">{{ key.macos }}</span>
        <span class="in-[.ui-macos]:hidden">{{ key.other }}</span>
      } @else {
        {{ key() }}
      }
    </ui-primitive>
  `,
})
export class UiKbd {
  readonly as = input('kbd', { transform: orDefault<ElementTag>('kbd') });
  readonly value = input<string>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  private readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly platformKey = computed(() => PLATFORM_KEYS[this.value() ?? '']);
  protected readonly key = computed(() => {
    const value = this.value();
    return value && (KBD_KEYS[value] || value);
  });
  private readonly styles = componentTheme('kbd', theme);
  protected readonly classes = computed(() => this.styles().base({
    class: [this.ui()?.['base'], this.rootClass()], color: this.color(), variant: this.variant(), size: this.size(),
  }));

  constructor() {
    const document = inject(DOCUMENT);
    onMounted(() => {
      if (isMac()) document.documentElement.classList.add('ui-macos');
    });
  }
}
