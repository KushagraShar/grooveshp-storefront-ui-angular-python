import { isEqual } from 'ohash/utils';
import type { AvatarOptions } from '../avatar/avatar';
import type { UiOverrides } from './theme';
import type { ClassValue } from './tv';

/** One line of a list to choose from, or the title of what follows it, or a line between two. */
export interface SelectOption {
  type?: 'label' | 'separator' | 'item';
  label?: string;
  value?: unknown;
  description?: string;
  icon?: string;
  avatar?: AvatarOptions;
  disabled?: boolean;
  /** `preventDefault()` leaves it unchosen. */
  onSelect?: (event: Event) => void;
  class?: ClassValue;
  ui?: UiOverrides;
}

/** A text or a number stands for itself. Of an object the slots get whatever else it holds. */
export type SelectItem = string | number | boolean | null | SelectOption;
/** Items, or groups of them. */
export type SelectItems = readonly (SelectItem | object)[];

/** How the value of an item is told from another: by a property of it, or by a function. */
export type CompareBy = string | ((a: never, b: never) => boolean);

/** An item with what a list needs of it. */
export interface DrawnItem {
  item: SelectItem;
  /** The item when it is an object. */
  option: SelectOption | undefined;
  value: unknown;
  label: string | undefined;
  description: string | undefined;
}

export interface ItemKeys {
  value?: string;
  label: string;
  description: string;
}

const isOption = (item: SelectItem): item is SelectOption => typeof item === 'object' && item !== null;
const textIn = (option: SelectOption, key: string) => (option as Readonly<Record<string, unknown>>)[key] as string | undefined;

/** The groups of a list, each item read by the names its caller gives its properties. */
export function drawnGroups(items: SelectItems | undefined, keys: ItemKeys): readonly (readonly DrawnItem[])[] {
  if (!items?.length) return [];
  const groups = (Array.isArray(items[0]) ? items : [items]) as readonly (readonly SelectItem[])[];
  return groups.map(group => group.map((item) => {
    const option = isOption(item) ? item : undefined;
    return {
      item,
      option,
      value: option && keys.value ? textIn(option, keys.value) : item,
      label: option ? textIn(option, keys.label) : String(item),
      description: option && textIn(option, keys.description),
    };
  }));
}

/** Whether an item can be chosen, and is not a title or a line. */
export const isChoice = ({ option }: DrawnItem): boolean => option?.type !== 'label' && option?.type !== 'separator';

export function sameValue(a: unknown, b: unknown, by?: CompareBy): boolean {
  if (a === undefined || b === undefined) return false;
  if (a === null || b === null || typeof a === 'string') return a === b;
  if (typeof by === 'function') return (by as (a: unknown, b: unknown) => boolean)(a, b);
  if (by) return (a as Record<string, unknown>)[by] === (b as Record<string, unknown>)[by];
  return isEqual(a, b);
}
