import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault, useThemeColors } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import { progressBarAttrs, progressState } from '../progress/progress-bar';
import theme from '../theme/progress-group';

export interface ProgressGroupItem {
  value?: number;
  label?: string;
  icon?: string;
  color?: string;
  slot?: string;
  class?: ClassValue;
  ui?: UiOverrides;
}

/** Several values on one bar, each with its own colour, and a list that names them. */
@Component({
  selector: 'ui-progress-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './progress-group.html',
})
export class UiProgressGroup {
  private readonly themeColors = useThemeColors('progressGroup', theme);

  readonly as = input<ElementTag>();
  readonly items = input<readonly ProgressGroupItem[]>();
  readonly max = input<number | undefined>(100);
  readonly status = input<boolean>();
  readonly size = input<string>();
  readonly color = input<string>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly realMax = computed(() => {
    const max = Number(this.max() ?? 100);
    return Number.isFinite(max) && max > 0 ? max : 100;
  });
  protected readonly parts = computed(() => (this.items() ?? []).map((item) => {
    const max = this.realMax();
    const value = Math.min(Math.max(Number(item.value) || 0, 0), max);
    const color = item.color || this.color();
    return {
      item,
      color,
      customColor: color && !this.themeColors().has(color) ? color : undefined,
      percent: (value / max) * 100,
      barAttrs: progressBarAttrs(value, max, item.label || undefined),
      stateAttrs: progressState(value, max),
    };
  }));
  protected readonly percent = computed(() => Math.min(100, Math.round(this.parts().reduce((total, { percent }) => total + percent, 0))));
  protected readonly hasList = computed(() => {
    const items = this.items();
    return !!items?.length && (items.some(item => item.label || item.icon || item.slot)
      || ['item', 'item-leading', 'item-label', 'item-trailing'].some(slot => this.slots()[slot]));
  });
  protected readonly round = Math.round;

  protected readonly attrs = computed(() => ({ 'data-orientation': this.orientation(), 'data-slot': 'root', ...this.rootAttrs() }));
  protected readonly styles = componentTheme('progressGroup', theme, () => ({ size: this.size(), color: this.color(), orientation: this.orientation() }));
}
