import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { controlled } from '../core/overlay/controlled';
import { Typeahead } from '../core/overlay/typeahead';
import { UiRovingFocus } from '../core/roving-focus';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/tree';
import { rowsInOrder } from './tree-item';
import type { TreeItem, TreeRow, TreeSelectEvent } from './tree-item';

/** How far in the rows of a level start when all are in one list, in steps of the spacing scale: those of the nested lists. */
const INDENTS: Readonly<Record<string, { base: number; perLevel: number }>> = {
  xs: { base: 2, perLevel: 5.5 },
  sm: { base: 2.5, perLevel: 6 },
  md: { base: 2.5, perLevel: 6.5 },
  lg: { base: 3, perLevel: 7 },
  xl: { base: 3, perLevel: 7.5 },
};

const ROW = '[role="treeitem"]';

/**
 * Items that hold others, which open and close. One is chosen by a press, Enter or a space. The arrow keys go up and down
 * the rows, into a level and out of it, and letters lead to the row that starts with them.
 *
 * The `item-wrapper` slot draws a whole row: it puts the `attrs` it is handed on the element that is the row, by `[uiAttrs]`.
 */
@Component({
  selector: 'ui-tree',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiIcon, UiRovingFocus],
  host: { 'data-host': '' },
  templateUrl: './tree.html',
})
export class UiTree {
  private readonly icons = useAppConfig().ui.icons;
  private readonly dir = useLocale().dir;
  private readonly typeahead = new Typeahead();

  readonly items = input<readonly TreeItem[]>();
  readonly color = input<string>();
  readonly size = input<string>();
  /** What tells an item from the others; its label when left out. */
  readonly getKey = input<(item: TreeItem) => string | undefined>();
  readonly labelKey = input('label', { transform: orDefault('label') });
  readonly trailingIcon = input<string>();
  readonly expandedIcon = input<string>();
  readonly collapsedIcon = input<string>();
  /** Whether each level is a list inside its item's; else all rows are in one list, set in by their level. */
  readonly nested = input(true, { transform: orDefault(true) });
  readonly modelValue = input<TreeItem>();
  /** The keys of the open items. */
  readonly expanded = input<string[]>();
  readonly defaultExpanded = input<string[]>();
  readonly disabled = input<boolean>();
  readonly loop = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly modelValueChange = output<TreeItem | undefined>();
  readonly expandedChange = output<string[]>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly chosen = linkedSignal(this.modelValue);
  private readonly open = controlled(this.expanded, this.expandedChange, () => this.defaultExpanded() ?? this.openAtFirst(this.items() ?? []));
  /** The key of the row that the Tab key leads to, once one has had the focus. */
  private readonly tabStop = signal<string | undefined>(undefined);
  private readonly roving = viewChild.required(UiRovingFocus);

  protected readonly rows = computed(() => {
    const chosen = this.chosen();
    return this.rowsOf(this.items() ?? [], 1, new Set(this.open()), chosen && this.keyOf(chosen));
  });
  /** Every row on screen, in order. */
  protected readonly shown = computed(() => rowsInOrder(this.rows()));
  protected readonly hasEnabled = computed(() => this.shown().some(({ disabled }) => !disabled));

  protected readonly openIcon = computed(() => this.expandedIcon() ?? this.icons.folderOpen);
  protected readonly closedIcon = computed(() => this.collapsedIcon() ?? this.icons.folder);
  protected readonly toggleIcon = computed(() => this.trailingIcon() ?? this.icons.chevronDown);
  protected readonly styles = componentTheme('tree', theme, () => ({ color: this.color(), size: this.size() }));

  /** What the slots of each row are told. */
  protected readonly scopes = computed(() => new Map(this.shown().map((row, place) => [row, this.scopeOf(row, this.nested() ? row.index : place)])));

  /** What a template is handed has no type of its own. */
  protected readonly asRow = (row: unknown) => row as TreeRow;

  protected slotName(item: TreeItem, part: string): string {
    return `${item.slot || 'item'}-${part}`;
  }

  protected indentOf(level: number): string {
    const { base, perLevel } = INDENTS[this.size() ?? 'md'] ?? INDENTS['md']!;
    return `calc(var(--spacing) * ${(level - 1) * perLevel + base})`;
  }

  private scopeOf(row: TreeRow, index: number) {
    const { item, level, expanded, selected, disabled } = row;
    return {
      item, index, level, expanded, selected,
      ui: this.styles(),
      handleSelect: () => this.choose(row),
      handleToggle: () => this.toggle(row),
      attrs: {
        'role': 'treeitem',
        'tabindex': this.tabStop() === row.key ? 0 : -1,
        'aria-selected': selected,
        'aria-expanded': item.children ? expanded : undefined,
        'aria-level': level,
        'aria-disabled': disabled || undefined,
        'data-orientation': 'vertical',
        'data-indent': level,
        'data-selected': selected ? '' : undefined,
        'data-expanded': expanded ? '' : undefined,
        'data-disabled': disabled ? '' : undefined,
        'data-reka-collection-item': '',
      },
    };
  }

  protected onRowFocus(element: HTMLElement): void {
    this.tabStop.set(this.rowOf(element)?.key);
  }

  protected onClick(event: MouseEvent): void {
    const row = this.rowOf((event.target as Element).closest<HTMLElement>(ROW));
    if (!row) return;
    event.stopPropagation();
    if (row.disabled) return;
    this.select(row, event);
    this.toggle(row);
  }

  protected onKeyDown(event: KeyboardEvent): void {
    const element = event.target as HTMLElement;
    const row = this.rowOf(element);
    if (!row) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!row.disabled) this.select(row, event);
    }
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      if (row.disabled) return;
      if ((event.key === 'ArrowRight') === (this.dir() === 'ltr')) this.goIn(row, element);
      else this.goOut(row, element);
    }
    else if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      this.typeahead.next(event.key, this.roving().items(), ({ textContent }) => textContent.trim(), element)?.focus();
    }
  }

  /** Opens a closed row; from an open one goes to the first under it. */
  private goIn(row: TreeRow, element: HTMLElement): void {
    if (!row.item.children) return;
    if (!row.expanded) this.toggle(row);
    else this.focusNearest(element, row.level + 1, items => items);
  }

  /** Closes an open row; from a closed one goes to the one it is under. */
  private goOut(row: TreeRow, element: HTMLElement): void {
    if (row.expanded) this.toggle(row);
    else this.focusNearest(element, row.level - 1, items => items.toReversed());
  }

  private focusNearest(from: HTMLElement, level: number, order: (items: HTMLElement[]) => HTMLElement[]): void {
    const items = order(this.roving().items());
    items.slice(items.indexOf(from) + 1).find(({ dataset }) => Number(dataset['indent']) === level)?.focus();
  }

  private select(row: TreeRow, originalEvent: Event): void {
    const event: TreeSelectEvent = new CustomEvent('tree.select', {
      cancelable: true,
      detail: { originalEvent, value: row.item, isExpanded: row.expanded, isSelected: row.selected },
    });
    row.item.onSelect?.(event, row.item);
    if (!event.defaultPrevented) this.choose(row);
  }

  /** The chosen item, chosen again, is chosen no more. */
  private choose(row: TreeRow): void {
    const next = row.selected ? undefined : { ...row.item };
    this.chosen.set(next);
    this.modelValueChange.emit(next);
  }

  private toggle({ item, key, expanded }: TreeRow): void {
    if (!item.children) return;
    this.open.set(expanded ? this.open().filter(one => one !== key) : [...this.open(), key]);
  }

  /** The row of an element: the rows stand in the page in the order of {@link shown}. */
  private rowOf(element: HTMLElement | null): TreeRow | undefined {
    if (!element) return undefined;
    const tree = element.closest('[role="tree"]')!;
    return this.shown()[[...tree.querySelectorAll(ROW)].indexOf(element)];
  }

  private rowsOf(items: readonly TreeItem[], level: number, open: ReadonlySet<string>, chosen: string | undefined): TreeRow[] {
    return items.map((item, index) => {
      const key = this.keyOf(item);
      const expanded = open.has(key);
      return {
        item, key, index, level, expanded,
        label: this.labelOf(item),
        selected: key === chosen,
        disabled: !!(item.disabled || this.disabled()),
        children: expanded ? this.rowsOf(item.children ?? [], level + 1, open, chosen) : [],
      };
    });
  }

  private openAtFirst(items: readonly TreeItem[]): string[] {
    return items.flatMap(item => [...(item.defaultExpanded ? [this.keyOf(item)] : []), ...this.openAtFirst(item.children ?? [])]);
  }

  private labelOf(item: TreeItem): string | undefined {
    return item[this.labelKey()] as string | undefined;
  }

  private keyOf(item: TreeItem): string {
    return (this.getKey()?.(item) || this.labelOf(item)) ?? '';
  }
}
