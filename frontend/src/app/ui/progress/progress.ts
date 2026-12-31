import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault, useThemeColors } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/progress';
import { progressBarAttrs, progressState } from './progress-bar';

/** How far something is: a bar, which runs to and fro while there is no value to show. `max` as a list names its steps. */
@Component({
  selector: 'ui-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './progress.html',
})
export class UiProgress {
  private readonly dir = useLocale().dir;
  private readonly themeColors = useThemeColors('progress', theme);

  readonly as = input<ElementTag>();
  readonly modelValue = input<number | null | undefined>(null);
  readonly max = input<number | readonly unknown[]>();
  /** Writes the percentage beside the bar. */
  readonly status = input<boolean>();
  readonly inverted = input<boolean | undefined>(false);
  readonly size = input<string>();
  readonly color = input<string>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });
  readonly animation = input<string>();
  readonly getValueLabel = input<(value: number | null, max: number) => string | undefined>();
  readonly getValueText = input<(value: number | null, max: number) => string | undefined>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly value = computed(() => this.modelValue() ?? null);
  protected readonly steps = computed(() => {
    const max = this.max();
    return Array.isArray(max) ? max as readonly unknown[] : undefined;
  });
  private readonly realMax = computed(() => {
    const max = this.max();
    if (this.value() === null || !max) return 100;
    return typeof max === 'number' ? max : max.length - 1;
  });
  protected readonly percent = computed(() => {
    const value = this.value();
    if (value === null) return undefined;
    return value < 0 ? 0 : value > this.realMax() ? 100 : Math.round((value / this.realMax()) * 100);
  });

  protected readonly attrs = computed(() => ({ 'data-orientation': this.orientation(), 'data-slot': 'root', ...this.rootAttrs() }));
  protected readonly barAttrs = computed(() => progressBarAttrs(
    this.value(), this.realMax(), this.getValueLabel()?.(this.value(), this.realMax()), this.getValueText()?.(this.value(), this.realMax()),
  ));
  protected readonly indicatorAttrs = computed(() => progressState(this.value(), this.realMax()));
  protected readonly shift = computed(() => {
    const percent = this.percent();
    if (percent === undefined) return undefined;
    const vertical = this.orientation() === 'vertical';
    const forwards = vertical || this.dir() === 'ltr' ? !!this.inverted() : !this.inverted();
    return `translate${vertical ? 'Y' : 'X'}(${forwards ? '' : '-'}${100 - percent}%)`;
  });
  /** A colour that is none of the theme's is a CSS colour. */
  protected readonly customColor = computed(() => {
    const color = this.color();
    return color && !this.themeColors().has(color) ? color : undefined;
  });

  protected readonly styles = componentTheme('progress', theme, () => ({
    animation: this.animation(),
    size: this.size(),
    color: this.color(),
    orientation: this.orientation(),
    inverted: this.inverted() ?? false,
  }));

  protected stepVariant(index: number): 'active' | 'first' | 'last' | 'other' {
    if (index !== Number(this.modelValue())) return 'other';
    return index === 0 ? 'first' : 'active';
  }
}
