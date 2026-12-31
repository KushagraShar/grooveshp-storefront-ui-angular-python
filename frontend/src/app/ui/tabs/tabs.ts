import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, contentChildren, input, output, signal, viewChild, viewChildren,
} from '@angular/core';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import { UiBadge } from '../badge/badge';
import type { BadgeOptions } from '../badge/badge';
import type { Orientation } from '../core/arrow-navigation';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { useLocale } from '../core/locale';
import { controlled } from '../core/overlay/controlled';
import { uniqueId } from '../core/overlay/dom';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiRovingFocus } from '../core/roving-focus';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/tabs';
import { UiTabPanel } from './tab-panel';

export type TabValue = string | number;

export interface TabsItem {
  label?: string;
  icon?: string;
  avatar?: AvatarOptions;
  badge?: string | number | BadgeOptions;
  /** Names the slot that draws its panel, in place of `content`. */
  slot?: string;
  content?: string;
  /** What `modelValue` says when it is chosen; its place in the list when left out. */
  value?: TabValue;
  disabled?: boolean;
  class?: ClassValue;
  ui?: UiOverrides;
  [key: string]: unknown;
}

/**
 * Tabs, with a panel each unless `content` is off. The row is one stop of the Tab key: from it the arrow keys move
 * between the tabs, and a tab is chosen as it takes the focus, or by Enter or Space when `activationMode` is manual.
 */
@Component({
  selector: 'ui-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiIcon, UiPrimitive, UiRovingFocus, UiTabPanel],
  host: { 'data-host': '' },
  templateUrl: './tabs.html',
})
export class UiTabs {
  private readonly baseId = uniqueId('reka-tabs');
  protected readonly dir = useLocale().dir;
  protected readonly Avatar = UiAvatar;
  protected readonly Badge = UiBadge;

  readonly as = input<ElementTag>();
  readonly items = input<readonly TabsItem[]>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  readonly orientation = input('horizontal', { transform: orDefault<Orientation>('horizontal') });
  /** Whether it draws the panels too, or only the row of tabs. */
  readonly content = input(true, { transform: orDefault(true) });
  readonly valueKey = input('value', { transform: orDefault('value') });
  readonly labelKey = input('label', { transform: orDefault('label') });
  readonly modelValue = input<TabValue>();
  readonly defaultValue = input('0', { transform: orDefault<TabValue>('0') });
  readonly activationMode = input<'automatic' | 'manual'>();
  readonly unmountOnHide = input(true, { transform: orDefault(true) });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly modelValueChange = output<TabValue>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly chosen = controlled(this.modelValue, this.modelValueChange, () => this.defaultValue());

  protected readonly attrs = computed(() => ({ 'dir': this.dir(), 'data-orientation': this.orientation(), 'data-slot': 'root', ...this.rootAttrs() }));
  protected readonly styles = componentTheme('tabs', theme, () => ({
    color: this.color(), variant: this.variant(), size: this.size(), orientation: this.orientation(),
  }));

  protected readonly entries = computed(() => (this.items() ?? []).map((item, index) => {
    const value = (item[this.valueKey()] as TabValue | undefined) ?? String(index);
    const { badge } = item;
    return {
      item,
      value,
      label: item[this.labelKey()] as string | undefined,
      badge: typeof badge === 'object' ? badge : badge || badge === 0 ? { label: badge } as BadgeOptions : undefined,
      selected: value === this.chosen(),
      triggerId: `${this.baseId}-trigger-${value}`,
      contentId: `${this.baseId}-content-${value}`,
    };
  }));
  protected readonly hasEnabled = computed(() => this.entries().some(({ item }) => !item.disabled));
  /** The id of the tab that the Tab key leads to, once one has had the focus. */
  protected readonly tabStop = signal<string | undefined>(undefined);

  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly tabs = viewChildren<ElementRef<HTMLButtonElement>>('tab');
  protected readonly indicator = signal<{ size: number; thickness: number; position: number } | undefined>(undefined);

  constructor() {
    afterRenderEffect((onCleanup) => {
      this.entries();
      const observer = new ResizeObserver(() => this.placeIndicator());
      for (const { nativeElement } of [this.list(), ...this.tabs()]) observer.observe(nativeElement);
      this.placeIndicator();
      onCleanup(() => observer.disconnect());
    });
  }

  protected onTabPress(event: MouseEvent, value: TabValue): void {
    if (event.button !== 0 || event.defaultPrevented) return;
    if (event.ctrlKey) {
      event.preventDefault();
      return;
    }
    this.chosen.set(value);
  }

  protected onTabFocus(value: TabValue): void {
    if (this.activationMode() !== 'manual') this.chosen.set(value);
  }

  protected onTabKey(event: KeyboardEvent, value: TabValue): void {
    if (event.key === 'Enter' || event.key === ' ') this.chosen.set(value);
  }

  private placeIndicator(): void {
    const tab = this.tabs().find(({ nativeElement }) => nativeElement.dataset['state'] === 'active')?.nativeElement;
    if (!tab) return;
    const { offsetWidth, offsetHeight, offsetLeft, offsetTop } = tab;
    this.indicator.set(this.orientation() === 'horizontal'
      ? { size: offsetWidth, thickness: offsetHeight, position: offsetLeft }
      : { size: offsetHeight, thickness: offsetWidth, position: offsetTop });
  }
}
