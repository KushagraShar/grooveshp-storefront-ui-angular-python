import type { UiOverrides } from './theme';
import type { ClassValue } from './tv';

/** What tells an answer from the others: a text, or the number a record goes by. */
export type ChoiceValue = string | number;

/** One answer of a group of radios or checkboxes. */
export interface ChoiceItem<V extends ChoiceValue = string> {
  value?: V;
  label?: string;
  description?: string;
  disabled?: boolean;
  /** Drawn above the label where the group hides its indicator. */
  icon?: string;
  class?: ClassValue;
  ui?: UiOverrides;
  /** Anything else is for the slots, which get the item. */
  [key: string]: unknown;
}

export type DrawnChoice<V extends ChoiceValue = string> = ChoiceItem<V> & { id: string; value: V };

/** The answers as they are drawn; one given as a text or a number is its own label. */
export function drawnChoices<V extends ChoiceValue = string>(
  items: readonly (string | number | ChoiceItem<V>)[] | undefined, groupId: string,
): DrawnChoice<V>[] {
  return (items ?? []).map((given) => {
    const item: ChoiceItem<V> = typeof given === 'object' ? given : { value: String(given) as V, label: String(given) };
    const value = item.value ?? ('' as V);
    return { ...item, value, id: `${groupId}:${value}` };
  });
}
