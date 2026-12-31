import { Component, computed, input, signal } from '@angular/core';
import { UiAttrs } from '../ui/core/attrs';
import type { RootAttrs } from '../ui/core/attrs';
import { cx } from '../ui/core/tv';
import type { ClassValue } from '../ui/core/tv';
import { onDestroy, onMounted } from './lifecycle';
import { useI18n } from './i18n';

const UNITS: readonly [Intl.RelativeTimeFormatUnit, number][] = [
  ['second', 60], ['minute', 60], ['hour', 24], ['day', 30.44], ['month', 12], ['year', Infinity],
];

/** `3 days ago`, in the largest unit that fits. */
function relativeText(date: Date, now: number, locale: string, options: Intl.RelativeTimeFormatOptions): string {
  let amount = (date.getTime() - now) / 1000;
  for (const [unit, next] of UNITS) {
    if (Math.abs(Math.round(amount)) < next) return new Intl.RelativeTimeFormat(locale, options).format(Math.round(amount), unit);
    amount /= next;
  }
  return '';
}

/** A moment as the visitor's language writes it, or how long ago it was. */
@Component({
  selector: 'app-time-text',
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: '<time [attr.datetime]="iso()" [attr.title]="titleText()" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">{{ text() }}</time>',
})
export class TimeText {
  readonly datetime = input.required<string | number | Date>();
  readonly locale = input<string>();
  readonly relative = input<boolean | ''>();
  readonly title = input<string | boolean>();
  readonly timeZone = input<string | undefined>();
  readonly dateStyle = input<Intl.DateTimeFormatOptions['dateStyle']>();
  readonly timeStyle = input<Intl.DateTimeFormatOptions['timeStyle']>();
  readonly weekday = input<Intl.DateTimeFormatOptions['weekday']>();
  readonly day = input<Intl.DateTimeFormatOptions['day']>();
  readonly month = input<Intl.DateTimeFormatOptions['month']>();
  readonly year = input<Intl.DateTimeFormatOptions['year']>();
  readonly hour = input<Intl.DateTimeFormatOptions['hour']>();
  readonly minute = input<Intl.DateTimeFormatOptions['minute']>();
  readonly second = input<Intl.DateTimeFormatOptions['second']>();
  readonly hour12 = input<boolean>();
  readonly timeZoneName = input<Intl.DateTimeFormatOptions['timeZoneName']>();
  /** `auto` writes `yesterday`, `always` writes `1 day ago`. */
  readonly numeric = input<Intl.RelativeTimeFormatOptions['numeric']>();
  readonly relativeStyle = input<Intl.RelativeTimeFormatOptions['style']>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  protected readonly cx = cx;

  private readonly language = useI18n().locale;
  private readonly now = signal(Date.now());
  private readonly date = computed(() => new Date(this.datetime()));
  private readonly isRelative = computed(() => this.relative() === true || this.relative() === '');
  private readonly options = computed((): Intl.DateTimeFormatOptions => {
    const given = {
      timeZone: this.timeZone(), dateStyle: this.dateStyle(), timeStyle: this.timeStyle(), weekday: this.weekday(), day: this.day(), month: this.month(),
      year: this.year(), hour: this.hour(), minute: this.minute(), second: this.second(), hour12: this.hour12(), timeZoneName: this.timeZoneName(),
    };
    return Object.fromEntries(Object.entries(given).filter(([, value]) => value !== undefined));
  });

  protected readonly iso = computed(() => (Number.isNaN(this.date().getTime()) ? undefined : this.date().toISOString()));
  protected readonly text = computed(() => {
    if (this.iso() === undefined) return '';
    const locale = this.locale() ?? this.language();
    return this.isRelative()
      ? relativeText(this.date(), this.now(), locale, { numeric: this.numeric(), style: this.relativeStyle() })
      : new Intl.DateTimeFormat(locale, this.options()).format(this.date());
  });
  protected readonly titleText = computed(() => {
    const title = this.title();
    return title === true || title === '' ? this.iso() : title || undefined;
  });

  constructor() {
    let timer: ReturnType<typeof setInterval> | undefined;
    onMounted(() => {
      if (this.isRelative()) timer = setInterval(() => this.now.set(Date.now()), 1000);
    });
    onDestroy(() => clearInterval(timer));
  }
}
