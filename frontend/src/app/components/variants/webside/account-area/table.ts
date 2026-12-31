import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input } from '@angular/core';
import type { RootAttrs } from '@ui/core/attrs';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import type { UiOverrides } from '@ui/core/theme';
import { UiTable } from '@ui/table/table';
import type { TableColumn } from '@ui/table/table';

// Whole class names, for Tailwind to find.
const HIDDEN_WHEN_NARROW = { lg: '@max-lg:hidden', '2xl': '@max-2xl:hidden' } as const;

const HIDDEN_WHEN_WIDE = { lg: '@lg:hidden', '2xl': '@2xl:hidden' } as const;

/**
 * The account area's table. Where its own box is narrower than `stackBelow`
 * (a phone, a half-width column of a desktop) the `under` columns are hidden
 * and each cell of theirs is written under the `main` one, so the row's last
 * column, its menu, is never off screen. A column's cell is one
 * `<id>-cell` slot, drawn in both places: `stacked` says it is under the main
 * one, where it has no header to name it.
 */
@Component({
  selector: 'app-webside-account-area-table',
  imports: [NgTemplateOutlet, UiSlot, UiTable],
  host: { 'data-host': '' },
  templateUrl: './table.html',
})
export class WebsideAccountAreaTable<T extends Record<string, unknown>> {
  readonly columns = input.required<TableColumn<T>[]>();
  readonly data = input.required<T[]>();
  readonly main = input.required<string>();
  readonly under = input.required<string[]>();
  readonly stackBelow = input.required<'lg' | '2xl'>();
  readonly loading = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootAttrs = input<RootAttrs>();
  /** `<id>-cell`, given `row` and `stacked`, `<id>-header`, and `empty`. */
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly HIDDEN_WHEN_WIDE = HIDDEN_WHEN_WIDE;

  protected readonly drawn = computed(() =>
    this.columns().map((column) => {
      const id = column.id ?? ('accessorKey' in column ? String(column.accessorKey) : '');
      const hidden = this.under().includes(id) ? HIDDEN_WHEN_NARROW[this.stackBelow()] : '';
      return { ...column, meta: { class: { th: hidden, td: `whitespace-normal ${hidden}` } } };
    }),
  );

  // The main column is drawn here, its own slot included.
  protected readonly otherCells = computed(() =>
    Object.keys(this.slots()).filter((name) => name.endsWith('-cell') && name !== `${this.main()}-cell`),
  );
  protected readonly headers = computed(() => Object.keys(this.slots()).filter((name) => name.endsWith('-header')));
}
