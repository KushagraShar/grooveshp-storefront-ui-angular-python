import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output, viewChild } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { focusIntent, focusTarget } from '../core/arrow-navigation';
import type { RootAttrs } from '../core/attrs';
import { UiCollapse } from '../core/collapse';
import { useLocale } from '../core/locale';
import { controlled } from '../core/overlay/controlled';
import { uniqueId } from '../core/overlay/dom';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/accordion';

export interface AccordionItem {
  label?: string;
  icon?: string;
  trailingIcon?: string;
  /** Names the slots that draw this item, in place of `content` and `body`. */
  slot?: string;
  content?: string;
  /** What `modelValue` says when it is open; its place in the list when left out. */
  value?: string;
  disabled?: boolean;
  class?: ClassValue;
  ui?: UiOverrides;
  [key: string]: unknown;
}

/** Titles one under another, each with a text that folds out under it: one at a time, or any number. */
@Component({
  selector: 'ui-accordion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiCollapse, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './accordion.html',
})
export class UiAccordion {
  private readonly config = useAppConfig();
  private readonly dir = useLocale().dir;
  private readonly baseId = uniqueId('reka-accordion');

  readonly as = input<ElementTag>();
  readonly items = input<readonly AccordionItem[]>();
  readonly type = input('single', { transform: orDefault<'single' | 'multiple'>('single') });
  /** Whether the one that is open can be closed again. */
  readonly collapsible = input(true, { transform: orDefault(true) });
  readonly modelValue = input<string | string[]>();
  readonly defaultValue = input<string | string[]>();
  readonly disabled = input<boolean>();
  readonly unmountOnHide = input(true, { transform: orDefault(true) });
  readonly trailingIcon = input<string>();
  readonly valueKey = input('value', { transform: orDefault('value') });
  readonly labelKey = input('label', { transform: orDefault('label') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly modelValueChange = output<string | string[] | undefined>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly root = viewChild.required(UiPrimitive);

  private readonly opened = controlled<string | string[] | undefined>(
    this.modelValue, this.modelValueChange, () => this.defaultValue() ?? (this.type() === 'single' ? undefined : []),
  );
  private readonly isOpen = (value: string) => {
    const opened = this.opened();
    return this.type() === 'single' ? opened === value : Array.isArray(opened) && opened.includes(value);
  };

  protected readonly styles = componentTheme('accordion', theme, () => ({ disabled: this.disabled() }));
  protected readonly trailingIconName = computed(() => this.trailingIcon() || this.config.ui.icons['chevronDown']);

  protected readonly entries = computed(() => (this.items() ?? []).map((item, index) => {
    const value = (item[this.valueKey()] as string | undefined) ?? String(index);
    const slots = this.slots();
    return {
      item,
      value,
      label: item[this.labelKey()] as string | undefined,
      open: this.isOpen(value),
      disabled: !!(this.disabled() || item.disabled),
      hasContent: !!(item.content || slots['content'] || slots['body'] || (item.slot && (slots[item.slot] || slots[`${item.slot}-body`]))),
      triggerId: `${this.baseId}-trigger-${index}`,
      contentId: `${this.baseId}-content-${index}`,
      toggle: () => this.toggle(value),
    };
  }));

  protected press(value: string, open: boolean): void {
    if (open && this.type() === 'single' && !this.collapsible()) return;
    this.toggle(value);
  }

  protected moveFocus(event: KeyboardEvent): void {
    const intent = event.key.startsWith('Page') ? undefined : focusIntent(event.key, 'vertical', this.dir());
    const triggers = [...this.root().element()?.querySelectorAll<HTMLElement>('[data-reka-collection-item]') ?? []];
    const current = event.target as HTMLElement;
    if (!intent || !triggers.includes(current)) return;
    event.preventDefault();
    focusTarget(triggers.filter(trigger => !trigger.hasAttribute('disabled')), current, intent)?.focus();
  }

  private toggle(value: string): void {
    const opened = this.opened();
    if (this.type() === 'single') this.opened.set(opened === value ? undefined : value);
    else {
      const open = Array.isArray(opened) ? opened : [opened].filter(one => one !== undefined);
      this.opened.set(open.includes(value) ? open.filter(one => one !== value) : [...open, value]);
    }
  }
}
