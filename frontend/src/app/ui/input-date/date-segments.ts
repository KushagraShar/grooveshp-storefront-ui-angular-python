import { DateFormatter, getLocalTimeZone } from '@internationalized/date';
import type { CalendarDateTime } from '@internationalized/date';

/** The parts of a date that are typed, each in a segment of its own. */
export type SegmentPart = 'day' | 'month' | 'year' | 'hour' | 'minute';

/** What is typed so far. A part that is empty is `null`. */
export type SegmentValues = Readonly<Partial<Record<SegmentPart, number | null>>>;

/** A segment as it is drawn. A `literal` is what stands between two of them. */
export interface DrawnSegment {
  part: SegmentPart | 'literal';
  text: string;
}

const DAY_PARTS: readonly SegmentPart[] = ['day', 'month', 'year'];
const TIME_PARTS: readonly SegmentPart[] = ['hour', 'minute'];

/** What an empty part of a day shows; one of the time shows dashes. */
const EMPTY_TEXTS: Readonly<Record<string, Partial<Record<SegmentPart, string>>>> = {
  el: { day: 'ηη', month: 'μμ', year: 'εεεε' },
  en: { day: 'dd', month: 'mm', year: 'yyyy' },
};

export const partsOf = (hasTime: boolean): readonly SegmentPart[] => (hasTime ? [...DAY_PARTS, ...TIME_PARTS] : DAY_PARTS);

export const toNative = (date: Pick<CalendarDateTime, 'toDate'>): Date => date.toDate(getLocalTimeZone());

/** The segments in the order of a language, on the 24-hour clock. `around` lends what is missing in `values`. */
export function drawSegments(values: SegmentValues, around: CalendarDateTime, hasTime: boolean, locale: string): DrawnSegment[] {
  const time = hasTime ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const : {};
  const arrangement = new DateFormatter(locale, { year: 'numeric', month: '2-digit', day: '2-digit', ...time });
  const written = new DateFormatter(locale, {
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
  });
  const textOf = (part: SegmentPart): string => {
    const value = values[part] ?? null;
    if (value === null) return (EMPTY_TEXTS[locale.split('-')[0]!] ?? EMPTY_TEXTS['en']!)[part] ?? '––';
    // The day may be one the month of `around` does not have.
    const date = around.set({ ...(part === 'day' && { month: values.month ?? 1 }), [part]: value });
    return written.formatToParts(toNative(date)).find(({ type }) => type === part)?.value ?? '';
  };
  return arrangement.formatToParts(toNative(around)).map(({ type, value }) => {
    const part = partsOf(hasTime).find(one => one === type);
    return part ? { part, text: textOf(part) } : { part: 'literal', text: value.trim() };
  });
}

/** The least and the most a part can be. */
export function boundsOf(part: SegmentPart, { month }: SegmentValues, around: CalendarDateTime): readonly [number, number] {
  switch (part) {
    case 'day': {
      const date = month ? around.set({ month }) : around;
      return [1, date.calendar.getDaysInMonth(date)];
    }
    case 'month': return [1, 12];
    case 'year': return [1, 9999];
    case 'hour': return [0, 23];
    case 'minute': return [0, 59];
  }
}

/** What a part is one step up or down. It goes round; an empty one starts at `around`, minutes at either end. */
export function nextValue(part: SegmentPart, values: SegmentValues, around: CalendarDateTime, direction: 1 | -1): number {
  const value = values[part] ?? null;
  if (value !== null) return around.set({ ...(part === 'day' && { month: values.month ?? 1 }), [part]: value }).cycle(part, direction)[part];
  if (part === 'minute') return direction > 0 ? 0 : 59;
  return around[part];
}

/** The state of a segment that is typed in. */
export interface Typing {
  /** Nothing was typed since it got the focus: what it holds is typed over. */
  isFresh: boolean;
  /** A zero came first, so one more digit is all there is to type. */
  isAfterZero: boolean;
}

export interface Typed {
  value: number | null;
  /** No other digit can follow: the focus goes on to the next segment. */
  isDone: boolean;
  isAfterZero: boolean;
}

/** What a digit makes of a segment that holds `held`. One that does not fit any more starts it over. */
export function typeDigit(part: SegmentPart, digit: number, held: number | null, isAfterZero: boolean, [first, last]: readonly [number, number]): Typed {
  if (part === 'year') {
    const year = Number(`${held ?? ''}${digit}`);
    const value = year > last ? digit : year;
    return { value: value || 1, isDone: value > 999, isAfterZero: false };
  }
  const whole = held === null ? digit : held * 10 + digit;
  if (held !== null && held < 10 && whole <= last) return { value: whole, isDone: true, isAfterZero: false };
  if (digit === 0) return { value: first === 0 ? 0 : null, isDone: false, isAfterZero: true };
  const isTooFar = held !== null && whole > last;
  return { value: digit, isDone: isAfterZero || isTooFar || digit > Math.floor(last / 10), isAfterZero: false };
}
