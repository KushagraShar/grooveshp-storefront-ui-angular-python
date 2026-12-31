import { getLocalTimeZone, isSameDay, isSameMonth, isSameYear, startOfMonth, startOfWeek, startOfYear } from '@internationalized/date';
import type { CalendarDate, DateDuration } from '@internationalized/date';

/** The days of a month, the months of a year, or a few years: each to pick from the one before it. */
export type CalendarView = 'day' | 'month' | 'year';

export const VIEWS: readonly CalendarView[] = ['day', 'month', 'year'];
export const YEARS_PER_PAGE = 12;

interface ViewRules {
  columns: number;
  /** How far a cell is from its neighbour. */
  unit: 'days' | 'months' | 'years';
  /** How far a page is from the next. */
  page: DateDuration;
  isSame: (a: CalendarDate, b: CalendarDate) => boolean;
  /** How a cell is written, and how it is read out. */
  text: Intl.DateTimeFormatOptions;
  label: Intl.DateTimeFormatOptions;
}

export const VIEW_RULES: Readonly<Record<CalendarView, ViewRules>> = {
  day: {
    columns: 7,
    unit: 'days',
    page: { months: 1 },
    isSame: isSameDay,
    text: { day: 'numeric' },
    label: { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' },
  },
  month: {
    columns: 4,
    unit: 'months',
    page: { years: 1 },
    isSame: isSameMonth,
    text: { month: 'short' },
    label: { month: 'long', year: 'numeric' },
  },
  year: {
    columns: 4,
    unit: 'years',
    page: { years: YEARS_PER_PAGE },
    isSame: isSameYear,
    text: { year: 'numeric' },
    label: { year: 'numeric' },
  },
};

/** The dates a view shows: six weeks around a month, the months of a year, or the years from `firstYear` on. */
export function datesOf(view: CalendarView, around: CalendarDate, firstYear: number, locale: string): CalendarDate[] {
  if (view === 'day') {
    const first = startOfWeek(startOfMonth(around), locale);
    return Array.from({ length: 42 }, (_, days) => first.add({ days }));
  }
  if (view === 'month') return Array.from({ length: 12 }, (_, months) => startOfYear(around).add({ months }));
  return Array.from({ length: YEARS_PER_PAGE }, (_, years) => startOfYear(around.set({ year: firstYear + years })));
}

export const firstYearOfDecade = (year: number): number => Math.floor(year / 10) * 10;

export const toNative = (date: CalendarDate): Date => date.toDate(getLocalTimeZone());

export function inRows<T>(cells: readonly T[], columns: number): T[][] {
  return Array.from({ length: Math.ceil(cells.length / columns) }, (_, row) => cells.slice(row * columns, (row + 1) * columns));
}
