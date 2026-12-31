/** `1` to `count`, for a template that draws something that many times. */
export const countTo = (count: number): number[] => Array.from({ length: Math.max(0, count) }, (_, i) => i + 1);

/** The entries of an object, for a template's `@for`. */
export const entriesOf = <K extends string, V>(object: Partial<Record<K, V>> | null | undefined): [K, V][] =>
  Object.entries(object ?? {}) as [K, V][];
