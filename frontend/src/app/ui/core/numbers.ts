/** Counting in steps, without the errors of binary fractions (0.1 + 0.2), and numbers as a language writes them. */

const decimalsOf = (value: number) => String(value).split('.')[1]?.length ?? 0;

const roundTo = (value: number, decimals: number) => Math.round(value * 10 ** decimals) / 10 ** decimals;

export function clamp(value: number, min = -Infinity, max = Infinity): number {
  return Math.min(max, Math.max(min, value));
}

export function addExactly(a: number, b: number): number {
  return roundTo(a + b, Math.max(decimalsOf(a), decimalsOf(b)));
}

/** The nearest number that is a whole count of steps from `min` (else from 0), and in bounds. */
export function snapToStep(value: number, step: number, min?: number, max = Infinity): number {
  const from = min ?? 0;
  const decimals = Math.max(decimalsOf(step), decimalsOf(from));
  const at = (steps: number) => roundTo(from + steps * step, decimals);
  const steps = roundTo((value - from) / step, 10);
  // Half a step goes away from zero.
  const nearest = at(Math.sign(steps) * Math.round(Math.abs(steps)));
  if (min !== undefined && nearest < min) return min;
  return nearest > max ? at(Math.floor(roundTo((max - from) / step, 10))) : nearest;
}

/** `value` as the nearest stop of a scale that starts at `min`; its two ends are stops too. */
export function stopOnScale(value: number, step: number, min: number, max: number): number {
  return clamp(roundTo(Math.round((value - min) / step) * step + min, decimalsOf(step)), min, max);
}

/** The options of a plain number that change how it is written. */
export type NumberTextOptions = Pick<Intl.NumberFormatOptions, 'maximumFractionDigits' | 'minimumFractionDigits' | 'useGrouping'>;

/** Numbers as the visitor's language writes them, and back. */
export interface NumberText {
  format(value: number): string;
  /** The number a text says, else `NaN`. */
  parse(text: string): number;
  /** Whether a text is a number, or the beginning of one, as far as it is typed. A minus is one only where `min` is below zero. */
  isBegun(text: string, min?: number): boolean;
  readonly hasDecimals: boolean;
}

export function numberText(locale: string, options: NumberTextOptions = {}): NumberText {
  const formatter = new Intl.NumberFormat(locale, options);
  const { useGrouping, maximumFractionDigits = 0 } = formatter.resolvedOptions();
  const parts = new Intl.NumberFormat(locale, { minimumFractionDigits: 1 }).formatToParts(10_000.5);
  const markOf = (type: string) => parts.find(part => part.type === type)?.value ?? '';
  const group = markOf('group');
  const decimal = markOf('decimal');
  const compact = (text: string) => text.replace(/\p{White_Space}|\p{Cf}/gu, '');
  const withoutGroups = (text: string) => (useGrouping ? text.replaceAll(group, '') : text);

  return {
    hasDecimals: maximumFractionDigits > 0,
    format: value => formatter.format(value),
    parse: (text) => {
      const digits = withoutGroups(compact(text));
      // Neither a mark for thousands where there is none, nor a point where the language writes a comma.
      if (!digits || digits.includes(group) || (decimal !== '.' && digits.includes('.'))) return NaN;
      return Number(digits.replace(decimal, '.'));
    },
    isBegun: (text, min = -Infinity) => {
      const digits = withoutGroups(compact(text)).replace(min < 0 ? /^-/ : '', '');
      return /^\d*$/.test(maximumFractionDigits > 0 ? digits.replace(decimal, '') : digits);
    },
  };
}
