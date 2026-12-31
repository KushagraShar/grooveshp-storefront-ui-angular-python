import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, contentChildren, input, output, viewChildren } from '@angular/core';
import { focusIntent, focusTarget } from '../core/arrow-navigation';
import type { RootAttrs } from '../core/attrs';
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
import theme from '../theme/stepper';

export interface StepperItem {
  title?: string;
  description?: string;
  icon?: string;
  content?: string;
  /** What `modelValue` says when it is open; its place in the list when left out. */
  value?: string | number;
  /** Names the slot that draws its content, and gives its parts slots of their own (`<slot>-title`...). */
  slot?: string;
  disabled?: boolean;
  class?: ClassValue;
  ui?: UiOverrides;
  [key: string]: unknown;
}

/**
 * The steps of a flow and the content of the open one. In a `linear` flow a step opens only once the one before it was.
 * `modelValue` is the value of the open step, or its place. The page moves it by `next()` and `prev()`.
 */
@Component({
  selector: 'ui-stepper',
  exportAs: 'uiStepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './stepper.html',
})
export class UiStepper {
  private readonly locale = useLocale();
  private readonly baseId = uniqueId('reka-stepper-item');

  readonly as = input<ElementTag>();
  readonly items = input.required<readonly StepperItem[]>();
  readonly size = input<string>();
  readonly color = input<string>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });
  readonly valueKey = input('value', { transform: orDefault('value') });
  readonly modelValue = input<string | number>();
  readonly defaultValue = input<string | number>();
  readonly disabled = input<boolean>();
  readonly linear = input(true, { transform: orDefault(true) });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly modelValueChange = output<string | number>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly open = controlled(this.modelValue, this.modelValueChange, () => this.defaultValue() ?? 0);
  /** The place of the open step. */
  protected readonly current = computed(() => {
    const open = this.open();
    return typeof open === 'string' ? this.items().findIndex(item => this.valueOf(item) === open) : open;
  });
  protected readonly currentItem = computed(() => this.items()[this.current()]);
  readonly hasNext = computed(() => this.current() < this.items().length - 1);
  readonly hasPrev = computed(() => this.current() > 0);

  protected readonly steps = computed(() => this.items().map((item, index) => ({
    item,
    index,
    state: index === this.current() ? 'active' : index < this.current() ? 'completed' : 'inactive',
    closed: !!item.disabled || !!this.disabled() || (this.linear() && index > this.current() + 1),
    titleId: `${this.baseId}-title-${index}`,
    descriptionId: `${this.baseId}-description-${index}`,
  })));
  private readonly triggers = viewChildren<ElementRef<HTMLButtonElement>>('trigger');

  protected readonly attrs = computed(() => ({
    'role': 'group',
    'aria-label': this.locale.t('stepper.label'),
    'data-linear': this.linear() ? '' : undefined,
    'data-orientation': this.orientation(),
    'data-slot': 'root',
    ...this.rootAttrs(),
  }));
  protected readonly styles = componentTheme('stepper', theme, () => ({ orientation: this.orientation(), size: this.size(), color: this.color() }));

  next(): void {
    if (this.hasNext()) this.goTo(this.current() + 1);
  }

  prev(): void {
    if (this.hasPrev()) this.goTo(this.current() - 1);
  }

  protected onPress(event: MouseEvent, index: number): void {
    if (event.button !== 0) return;
    if (event.ctrlKey) event.preventDefault();
    else this.goTo(index);
  }

  protected onKeyDown(event: KeyboardEvent, index: number): void {
    const opens = event.key === 'Enter' || event.key === ' ';
    if (!opens && !event.key.startsWith('Arrow')) return;
    event.preventDefault();
    if (opens) {
      if (!event.ctrlKey && !event.shiftKey) this.goTo(index);
      return;
    }
    const intent = focusIntent(event.key, this.orientation(), this.locale.dir());
    const reachable = this.triggers().map(({ nativeElement }) => nativeElement).filter(({ disabled }) => !disabled);
    if (intent) focusTarget(reachable, event.currentTarget as HTMLButtonElement, intent, false)?.focus();
  }

  protected slotName(item: StepperItem, part: string): string {
    return item.slot ? `${item.slot}-${part}` : part;
  }

  private goTo(index: number): void {
    const item = this.items()[index];
    this.open.set((item && this.valueOf(item)) ?? index);
  }

  private valueOf(item: StepperItem): string | number | undefined {
    return item[this.valueKey()] as string | number | undefined;
  }
}
