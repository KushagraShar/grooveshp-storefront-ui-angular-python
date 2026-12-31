import { ChangeDetectionStrategy, Component, ElementRef, computed, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { DateFormatter, endOfWeek, getLocalTimeZone, isSameDay, isSameMonth, startOfWeek, today } from '@internationalized/date';
import type { CalendarDate, DateDuration } from '@internationalized/date';
import { useAppConfig } from '@core/app-config';
import { nextRender } from '@core/lifecycle';
import { UiButton } from '../button/button';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { controlValue } from '../core/control-value';
import { useLocale } from '../core/locale';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/calendar';
import { VIEWS, VIEW_RULES, YEARS_PER_PAGE, datesOf, firstYearOfDecade, inRows, toNative } from './calendar-views';
import type { CalendarView } from './calendar-views';

const VIEW_LABELS = { day: 'calendar.label', month: 'calendar.monthPicker', year: 'calendar.yearPicker' } as const;

/** A month to pick a day from. Its heading leads to the months of the year, and on to other years. A picked day picked again is given up. */
@Component({
  selector: 'ui-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiButton],
  host: { 'data-host': '' },
  templateUrl: './calendar.html',
})
export class UiCalendar {
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  readonly modelValue = input<CalendarDate | null>();
  readonly modelValueChange = output<CalendarDate | undefined>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly icons = useAppConfig().ui.icons;
  private readonly locale = useLocale();
  protected readonly t = this.locale.t;
  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');

  private readonly model = controlValue<CalendarDate | null | undefined>(this.modelValue, this.modelValueChange, () => undefined);
  protected readonly view = signal<CalendarView>('day');
  private readonly rules = computed(() => VIEW_RULES[this.view()]);
  /** The date the keyboard is at. It decides what is in view. */
  private readonly current = linkedSignal<CalendarDate | null | undefined, CalendarDate>({
    source: this.model,
    computation: (value, before) => value ?? before?.value ?? today(getLocalTimeZone()),
  });
  /** Where a page of years begins: at a decade, or as many years from there as was turned. */
  private readonly firstYear = linkedSignal<number, number>({
    source: () => this.current().year,
    computation: (year, before) => {
      const isInView = before && year >= before.value && year < before.value + YEARS_PER_PAGE;
      return isInView ? before.value : firstYearOfDecade(year);
    },
  });

  protected readonly rows = computed(() => {
    const [view, current, selected, locale, { columns, isSame, text, label }] = [
      this.view(), this.current(), this.model(), this.locale.code(), this.rules(),
    ];
    const now = today(getLocalTimeZone());
    const [writeText, writeLabel] = [new DateFormatter(locale, text), new DateFormatter(locale, label)];
    const cells = datesOf(view, current, this.firstYear(), locale).map((date) => {
      const isOutside = view === 'day' && !isSameMonth(date, current);
      return {
        date,
        key: date.toString(),
        text: writeText.format(toNative(date)),
        label: writeLabel.format(toNative(date)),
        isSelected: view === 'day' && !!selected && isSameDay(date, selected),
        isNow: isSame(date, now),
        isOutside,
        isCurrent: !isOutside && isSame(date, current),
      };
    });
    return inRows(cells, columns);
  });
  protected readonly weekDays = computed(() => {
    const formatter = new DateFormatter(this.locale.code(), { weekday: 'narrow' });
    return this.rows()[0]!.map(({ date }) => formatter.format(toNative(date)));
  });
  protected readonly heading = computed(() => {
    const locale = this.locale.code();
    if (this.view() === 'year') return `${this.firstYear()} - ${this.firstYear() + YEARS_PER_PAGE - 1}`;
    const month = this.view() === 'day' ? 'long' : undefined;
    return new DateFormatter(locale, { month, year: 'numeric' }).format(toNative(this.current()));
  });
  protected readonly label = computed(() => this.t(VIEW_LABELS[this.view()]));

  protected readonly styles = componentTheme('calendar', theme, () => ({
    color: this.color(),
    variant: this.variant(),
    size: this.size(),
    view: this.view(),
  }));

  protected showNextView(): void {
    this.show(VIEWS[(VIEWS.indexOf(this.view()) + 1) % VIEWS.length]!);
  }

  /** Turns the pages. */
  protected turn(direction: 1 | -1, page: DateDuration = this.rules().page): void {
    const firstYear = this.firstYear();
    this.current.update(date => (direction > 0 ? date.add(page) : date.subtract(page)));
    if (this.view() === 'year') this.firstYear.set(firstYear + direction * YEARS_PER_PAGE);
  }

  /** Picks a day; a month or a year only leads to the view of what is in it. */
  protected pick(date: CalendarDate): void {
    const view = this.view();
    if (view === 'day') {
      const selected = this.model();
      this.current.set(date);
      this.model.set(selected && isSameDay(selected, date) ? undefined : date);
      return;
    }
    this.current.update(current => current.set(view === 'month' ? { year: date.year, month: date.month } : { year: date.year }));
    this.show(VIEWS[VIEWS.indexOf(view) - 1]!);
    void this.focusCurrent();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const { key } = event;
    if (key === 'Enter' || key === ' ') {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      this.pick(this.current());
    }
    else if (key === 'PageUp' || key === 'PageDown') {
      this.turn(key === 'PageDown' ? 1 : -1, this.view() === 'day' && event.shiftKey ? { years: 1 } : undefined);
    }
    else {
      const target = this.targetOf(key);
      if (!target) return;
      this.current.set(target);
    }
    event.preventDefault();
    event.stopPropagation();
    void this.focusCurrent();
  }

  /** The date a key leads to from the current one. */
  private targetOf(key: string): CalendarDate | undefined {
    const { columns, unit } = this.rules();
    const from = this.current();
    switch (key) {
      case 'ArrowLeft': return from.subtract({ [unit]: 1 });
      case 'ArrowRight': return from.add({ [unit]: 1 });
      case 'ArrowUp': return from.subtract({ [unit]: columns });
      case 'ArrowDown': return from.add({ [unit]: columns });
      case 'Home': return this.view() === 'day' ? startOfWeek(from, this.locale.code()) : undefined;
      case 'End': return this.view() === 'day' ? endOfWeek(from, this.locale.code()) : undefined;
      default: return undefined;
    }
  }

  private show(view: CalendarView): void {
    this.view.set(view);
    if (view === 'year') this.firstYear.set(firstYearOfDecade(this.current().year));
  }

  /** Has the focus follow the current date, if it was in the calendar: its cell may be gone from the page by then. */
  private async focusCurrent(): Promise<void> {
    const root = this.root().nativeElement;
    if (!root.contains(document.activeElement)) return;
    await nextRender();
    root.querySelector<HTMLElement>('[data-focused]')?.focus();
  }
}
