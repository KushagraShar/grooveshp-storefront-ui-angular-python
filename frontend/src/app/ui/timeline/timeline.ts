import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/timeline';

export interface TimelineItem {
  date?: string;
  title?: string;
  description?: string;
  icon?: string;
  avatar?: AvatarOptions;
  value?: string | number;
  /** Gives the item slots of its own: `<slot>-title`, `<slot>-date`... */
  slot?: string;
  class?: ClassValue;
  ui?: UiOverrides;
  [key: string]: unknown;
}

/** What happened, one after another, up to the one that is current (`modelValue`: its value, or its place). */
@Component({
  selector: 'ui-timeline',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './timeline.html',
})
export class UiTimeline {
  protected readonly Avatar = UiAvatar;

  readonly as = input<ElementTag>();
  readonly items = input.required<readonly TimelineItem[]>();
  readonly size = input<string>();
  readonly color = input<string>();
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  readonly valueKey = input('value', { transform: orDefault('value') });
  readonly modelValue = input<string | number>();
  readonly defaultValue = input<string | number>();
  /** The latest is first. */
  readonly reverse = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly attrs = computed(() => ({ 'data-orientation': this.orientation(), 'data-slot': 'root', ...this.rootAttrs() }));
  protected readonly styles = componentTheme('timeline', theme, () => ({
    orientation: this.orientation(), size: this.size(), color: this.color(), reverse: this.reverse(),
  }));

  /** The place of the current item, -1 when none is. */
  private readonly current = computed(() => {
    const value = this.modelValue() ?? this.defaultValue();
    if (value === undefined) return -1;
    if (typeof value === 'string') return this.items().findIndex(item => item[this.valueKey()] === value);
    return this.reverse() ? this.items().length - 1 - value : value;
  });

  protected stateOf(index: number): 'active' | 'completed' | null {
    const current = this.current();
    if (current === -1) return null;
    if (index === current) return 'active';
    return (this.reverse() ? index > current : index < current) ? 'completed' : null;
  }

  protected slotName(item: TimelineItem, part: string): string {
    return item.slot ? `${item.slot}-${part}` : part;
  }
}
