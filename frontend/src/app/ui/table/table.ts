import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/table';

export interface TableColumn<T = unknown> {
  /** Names its slots, `<id>-header` and `<id>-cell`; its `accessorKey` with `_` for each dot when left out, else its header. */
  id?: string;
  header?: string;
  /** Where its value is in a row, by a path: `product.name`. */
  accessorKey?: string;
  /** Reads its value from a row, where no path does. */
  accessorFn?: (row: T, index: number) => unknown;
  meta?: { class?: { th?: string; td?: string } };
}

export interface TableRow<T = unknown> {
  id: string;
  index: number;
  original: T;
}

type DrawnColumn<T> = TableColumn<T> & { id: string };

/** Rows under named columns. A cell shows its value as text, or what the template `<column>-cell` draws of its row. */
@Component({
  selector: 'ui-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './table.html',
})
export class UiTable<T = unknown> {
  protected readonly locale = useLocale();

  readonly as = input<ElementTag>();
  readonly data = input<readonly T[]>();
  readonly columns = input.required<readonly TableColumn<T>[]>();
  readonly caption = input<string>();
  /** What it says when it has no rows. */
  readonly empty = input<string>();
  readonly loading = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly styles = componentTheme('table', theme, () => ({ loading: this.loading() }));
  protected readonly drawnColumns = computed(() => this.columns().map((column): DrawnColumn<T> => ({
    ...column, id: column.id ?? column.accessorKey?.replaceAll('.', '_') ?? column.header ?? '',
  })));
  protected readonly rows = computed(() => (this.data() ?? []).map((original, index): TableRow<T> => ({ id: String(index), index, original })));

  protected textOf({ original, index }: TableRow<T>, { accessorFn, accessorKey }: TableColumn<T>): string {
    const value = accessorFn ? accessorFn(original, index) : accessorKey && valueAt(original, accessorKey);
    // A row keeps its height when a cell has nothing to say.
    return value === '' || value === null || value === undefined ? '\xA0' : String(value);
  }
}

function valueAt(row: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => (value as Record<string, unknown> | null | undefined)?.[key], row);
}
