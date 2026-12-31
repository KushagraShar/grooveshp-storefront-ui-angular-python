/** Moving the focus by the arrow keys. */

export type Orientation = 'horizontal' | 'vertical';
export type FocusIntent = 'first' | 'last' | 'prev' | 'next';

const INTENTS: Readonly<Record<string, FocusIntent>> = {
  ArrowLeft: 'prev', ArrowUp: 'prev', ArrowRight: 'next', ArrowDown: 'next', PageUp: 'first', Home: 'first', PageDown: 'last', End: 'last',
};

/** Where a key takes the focus in a row (`horizontal`), a column (`vertical`) or a grid, if anywhere. */
export function focusIntent(key: string, orientation: Orientation | undefined, dir: 'ltr' | 'rtl'): FocusIntent | undefined {
  if (orientation === 'vertical' && (key === 'ArrowLeft' || key === 'ArrowRight')) return undefined;
  if (orientation === 'horizontal' && (key === 'ArrowUp' || key === 'ArrowDown')) return undefined;
  const intent = INTENTS[key];
  if (dir === 'rtl' && (key === 'ArrowLeft' || key === 'ArrowRight')) return intent === 'prev' ? 'next' : 'prev';
  return intent;
}

/** The element an intent leads to from `current`, among `items` that can take the focus. Past the end it starts over when `loop`. */
export function focusTarget<T>(items: readonly T[], current: T, intent: FocusIntent, loop = true): T | undefined {
  if (intent === 'first') return items[0];
  if (intent === 'last') return items.at(-1);
  const next = items.indexOf(current) + (intent === 'next' ? 1 : -1);
  return loop ? items.at(next % items.length) : items[next];
}
