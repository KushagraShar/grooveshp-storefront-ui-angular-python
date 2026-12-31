import type { ClassValue } from '../core/tv';
import type { UiOverrides } from '../core/theme';

/** What a press on an item, or Enter or a space on it, is told as. `preventDefault()` keeps the item from being chosen. */
export type TreeSelectEvent = CustomEvent<{ originalEvent: Event; value: TreeItem; isExpanded: boolean; isSelected: boolean }>;

export interface TreeItem {
  label?: string;
  icon?: string;
  trailingIcon?: string;
  children?: TreeItem[];
  defaultExpanded?: boolean;
  disabled?: boolean;
  /** Gives the item slots of its own: `<slot>-label`, `<slot>-leading`... */
  slot?: string;
  class?: ClassValue;
  ui?: UiOverrides;
  onSelect?: (event: TreeSelectEvent, item: TreeItem) => unknown;
  [key: string]: unknown;
}

/** An item as the tree shows it. */
export interface TreeRow {
  item: TreeItem;
  key: string;
  label: string | undefined;
  /** Its place among its siblings, and how deep they stand, from 1. */
  index: number;
  level: number;
  expanded: boolean;
  selected: boolean;
  disabled: boolean;
  /** The rows under it, while it is open. */
  children: readonly TreeRow[];
}

/** The rows on screen, in their order. */
export const rowsInOrder = (rows: readonly TreeRow[]): TreeRow[] => rows.flatMap(row => [row, ...rowsInOrder(row.children)]);
