import { ChangeDetectionStrategy, Component, ElementRef, computed, input, linkedSignal, output, viewChildren } from '@angular/core';
import { DateFormatter, getLocalTimeZone, toCalendarDate, toCalendarDateTime, today } from '@internationalized/date';
import type { CalendarDate, CalendarDateTime } from '@internationalized/date';
import { focusIntent, focusTarget } from '../core/arrow-navigation';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiControlEnd } from '../core/control-end';
import { controlValue } from '../core/control-value';
import { useFieldGroup } from '../core/field-group';
import { hiddenFormField, staysWithin, useFormField } from '../core/form-field';
import { UiHiddenInput } from '../core/hidden-input';
import { useLocale } from '../core/locale';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/input-date';
import { boundsOf, drawSegments, nextValue, partsOf, toNative, typeDigit } from './date-segments';
import type { SegmentPart, SegmentValues, Typing } from './date-segments';

/** A day, or a day and a time, by the clock on the wall. */
export type DateInputValue = CalendarDate | CalendarDateTime;

const LABEL_KEYS = {
  day: 'inputDate.day', month: 'inputDate.month', year: 'inputDate.year', hour: 'inputDate.hour', minute: 'inputDate.minute',
} as const satisfies Record<SegmentPart, string>;

/**
 * A date typed part by part, in the order of the visitor's language: digits go on to the next part when one is full, the
 * arrow keys count a part or go to its neighbour. The model has a date once every part is filled, and none when one is
 * emptied.
 */
@Component({
  selector: 'ui-input-date',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiControlEnd, UiHiddenInput],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './input-date.html',
})
export class UiInputDate<T extends DateInputValue = CalendarDate> {
  protected readonly labelKeys = LABEL_KEYS;

  readonly id = input<string>();
  readonly name = input<string>();
  /** What is asked for: a day, or the time too, on the 24-hour clock. By default what the model has. */
  readonly granularity = input<'day' | 'minute'>();
  /** A date before this one is marked as wrong. */
  readonly minValue = input<DateInputValue>();
  /** The language the date is written in; that of the page by default. */
  readonly locale = input<string>();
  readonly icon = input<string>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  /** Keeps its size of text on every screen, a phone's too. */
  readonly fixed = input<boolean>();
  readonly required = input<boolean>();
  readonly disabled = input<boolean>();
  readonly readonly = input<boolean>();
  readonly modelValue = input<T | null>();
  readonly modelValueChange = output<T | undefined>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly page = useLocale();
  protected readonly t = this.page.t;
  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }));
  private readonly fieldGroup = useFieldGroup();
  private readonly spinnerRefs = viewChildren<ElementRef<HTMLElement>>('spinner');
  protected readonly spinners = computed(() => this.spinnerRefs().map(spinner => spinner.nativeElement));

  private readonly model = controlValue<T | null | undefined>(this.modelValue, this.modelValueChange, () => undefined);
  protected readonly hasTime = computed(() => {
    const value = this.model();
    return this.granularity() ? this.granularity() === 'minute' : !!value && 'hour' in value;
  });
  /** A whole date to count from and to format with: the model's, else the last one it had, else today. */
  private readonly around = linkedSignal<T | null | undefined, CalendarDateTime>({
    source: this.model,
    computation: (value, before) => (value ? toCalendarDateTime(value) : before?.value ?? toCalendarDateTime(today(getLocalTimeZone()))),
  });
  private readonly held = linkedSignal<T | null | undefined, SegmentValues>({
    source: this.model,
    computation: (value, before) => {
      const parts = partsOf(this.hasTime());
      if (value) return Object.fromEntries(parts.map(part => [part, toCalendarDateTime(value)[part]]));
      // A model without a date empties a full field; one that was given up because a part is missing leaves the others.
      const isPartial = before && Object.values(before.value).includes(null);
      return isPartial ? before.value : Object.fromEntries(parts.map(part => [part, null]));
    },
  });
  protected readonly isInvalid = computed(() => {
    const value = this.model();
    const min = this.minValue();
    return !!value && !!min && value.compare(min) < 0;
  });

  protected readonly segments = computed(() => {
    const [held, around, locale] = [this.held(), this.around(), this.locale() ?? this.page.code()];
    return drawSegments(held, around, this.hasTime(), locale).map(({ part, text }) => {
      if (part === 'literal') return { part, text };
      const [min, max] = boundsOf(part, held, around);
      const isEmpty = (held[part] ?? null) === null;
      const value = Math.min(held[part] ?? around[part], max);
      const month = () => new DateFormatter(locale, { month: 'long' }).format(toNative(around.set({ month: value })));
      return { part, text, min, max, isEmpty, value, spoken: isEmpty ? 'Empty' : part === 'month' ? `${value} - ${month()}` : String(value) };
    });
  });

  protected readonly attrs = computed(() => ({
    'aria-labelledby': this.field.labelId(), ...this.rootAttrs(), ...this.field.ariaAttrs(),
  }));
  protected readonly styles = componentTheme('inputDate', theme, () => ({
    color: this.field.color(),
    variant: this.variant(),
    size: this.size() ?? this.fieldGroup.size() ?? this.field.size(),
    highlight: this.field.highlight(),
    fixed: this.fixed(),
    leading: !!this.icon(),
    fieldGroup: this.fieldGroup.orientation(),
  }));
  protected readonly segmentClass = computed(() => this.styles().segment({ class: this.ui()?.['segment'] }));

  /** The part that has the focus, and how far it is typed. */
  private part: SegmentPart = 'day';
  private typing: Typing = { isFresh: true, isAfterZero: false };
  /** The text of a segment as it was before an input method (IME) wrote into it. */
  private composedOver?: { node: ChildNode; text: string | null };

  protected onFocus(part: SegmentPart): void {
    this.part = part;
    this.typing = { isFresh: true, isAfterZero: false };
  }

  protected onFocusMove(event: FocusEvent, type: 'blur' | 'focus'): void {
    if (staysWithin(event)) return;
    if (type === 'focus') this.field.emitFormFocus();
    else this.field.emitFormBlur();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const { key } = event;
    if (event.isComposing || key === 'Process' || key === 'Tab') return;
    const intent = key.startsWith('Arrow') ? focusIntent(key, 'horizontal', this.page.dir()) : undefined;
    if (intent) focusTarget(this.spinners(), event.currentTarget as HTMLElement, intent, false)?.focus();
    if (this.readonly()) return;
    event.preventDefault();
    if (key === 'ArrowUp') this.count(1);
    else if (key === 'ArrowDown') this.count(-1);
    else if (key === 'Backspace') this.erase();
    else if (/^\d$/.test(key)) this.type(Number(key));
  }

  /** The keys do the typing; nothing is written into the page by the browser. */
  protected onBeforeInput(event: InputEvent): void {
    if (!event.isComposing) event.preventDefault();
  }

  protected onCompose(event: CompositionEvent): void {
    const node = (event.target as HTMLElement).firstChild;
    this.composedOver = node ? { node, text: node.nodeValue } : undefined;
  }

  /** Takes the digits an input method wrote, and puts the segment's text back as the template left it. */
  protected onComposed(event: CompositionEvent): void {
    if (this.composedOver) {
      const { node, text } = this.composedOver;
      node.nodeValue = text;
      (event.target as HTMLElement).replaceChildren(node);
    }
    for (const digit of event.data.match(/\d/g) ?? []) this.type(Number(digit));
  }

  private type(digit: number): void {
    const { part } = this;
    const held = this.typing.isFresh ? null : this.held()[part] ?? null;
    const isAfterZero = !this.typing.isFresh && this.typing.isAfterZero;
    const typed = typeDigit(part, digit, held, isAfterZero, boundsOf(part, this.held(), this.around()));
    this.typing = { isFresh: false, isAfterZero: typed.isAfterZero };
    this.put(typed.value);
    if (!typed.isDone) return;
    const spinners = this.spinners();
    const at = spinners.findIndex(spinner => spinner === document.activeElement);
    spinners[at + 1]?.focus();
  }

  private count(direction: 1 | -1): void {
    this.put(nextValue(this.part, this.held(), this.around(), direction));
  }

  /** Takes the last digit away. */
  private erase(): void {
    const value = this.held()[this.part] ?? null;
    this.typing = { ...this.typing, isFresh: false };
    if (value !== null) this.put(value < 10 ? null : Math.trunc(value / 10));
  }

  private put(value: number | null): void {
    const held = { ...this.held(), [this.part]: value };
    this.held.set(held);
    const isWhole = Object.values(held).every(part => part !== null);
    if (!isWhole && (value !== null || !this.model())) return;
    const next = isWhole ? this.around().set(held as Record<SegmentPart, number>) : undefined;
    this.model.set((next && !this.hasTime() ? toCalendarDate(next) : next) as T | undefined);
    this.field.emitFormChange();
    this.field.emitFormInput();
  }
}
