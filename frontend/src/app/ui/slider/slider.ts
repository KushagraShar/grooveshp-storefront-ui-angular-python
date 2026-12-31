import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, viewChildren } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { controlValue } from '../core/control-value';
import { hiddenFormField, useFormField } from '../core/form-field';
import { useLocale } from '../core/locale';
import { clamp, stopOnScale } from '../core/numbers';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/slider';

const BACK_KEYS = ['ArrowLeft', 'ArrowDown', 'PageDown'];
const FORWARD_KEYS = ['ArrowRight', 'ArrowUp', 'PageUp'];
/** What `rootAttrs` say of the value: on a slider with one thumb they belong to that thumb. */
const THUMB_ATTRS = new Set(['aria-label', 'aria-labelledby', 'aria-describedby', 'aria-valuetext', 'aria-invalid', 'aria-errormessage']);

/** What is under way while a pointer is held down. */
interface Slide {
  /** The values as it began. */
  before: readonly number[];
  /** How far from the start of the thumb it is held. */
  grip: number;
}

/** A number on a scale, or a range between two: the model's value is a number or a list of them, as it was given. */
@Component({
  selector: 'ui-slider',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './slider.html',
})
export class UiSlider<T extends number | readonly number[] = number> {
  readonly id = input<string>();
  readonly color = input<string>();
  readonly size = input<string>();
  readonly disabled = input<boolean>();
  readonly min = input(0, { transform: orDefault(0) });
  readonly max = input(100, { transform: orDefault(100) });
  readonly step = input(1, { transform: orDefault(1) });
  readonly modelValue = input<T>();
  readonly modelValueChange = output<T>();
  /** The value is settled: the thumb was let go of, or a key moved it. */
  readonly changed = output();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly locale = useLocale();
  protected readonly field = useFormField(() => ({ id: this.id(), size: this.size(), color: this.color(), disabled: this.disabled() }));
  protected readonly off = computed(() => (this.field.disabled() ? '' : null));
  private readonly model = controlValue<T | undefined>(this.modelValue, this.modelValueChange, () => undefined);
  protected readonly values = computed<readonly number[]>(() => {
    const value = this.model();
    if (value === undefined) return [];
    return typeof value === 'number' ? [value] : value;
  });
  /** Where the thumbs stand. Without a value there is one, at the start. */
  protected readonly percents = computed(() => {
    const [min, max] = [this.min(), this.max()];
    const percents = this.values().map(value => (max > min ? clamp((100 * (value - min)) / (max - min), 0, 100) : 0));
    return percents.length ? percents : [0];
  });
  protected readonly range = computed(() => {
    const percents = this.percents();
    return { start: percents.length > 1 ? Math.min(...percents) : 0, end: Math.max(...percents) };
  });

  private readonly thumbs = viewChildren<ElementRef<HTMLElement>>('thumb');
  /** The thumb that was moved last, or has the focus. */
  protected moved = 0;
  private slide?: Slide;

  protected readonly attrs = computed(() => {
    const all = Object.entries(this.rootAttrs() ?? {});
    const isThumbs = ([name]: [string, unknown]) => this.percents().length === 1 && THUMB_ATTRS.has(name);
    return {
      root: Object.fromEntries(all.filter(attr => !isThumbs(attr))),
      thumb: { ...Object.fromEntries(all.filter(isThumbs)), ...this.field.ariaAttrs() },
    };
  });
  protected readonly isLabelledGroup = computed(() => {
    const { root } = this.attrs();
    return this.percents().length > 1 && !!(root['aria-label'] || root['aria-labelledby']);
  });

  protected readonly styles = componentTheme('slider', theme, () => ({
    disabled: this.field.disabled(),
    size: this.field.size(),
    color: this.field.color(),
    orientation: 'horizontal',
  }));

  protected thumbLabel(index: number): string | undefined {
    const { t } = this.locale;
    const total = this.percents().length;
    if (total === 1) return this.rootAttrs()?.['aria-labelledby'] ? undefined : t('slider.thumb');
    if (total === 2) return t(index === 0 ? 'slider.min' : 'slider.max');
    return t('slider.value', { index: index + 1, total });
  }

  protected onKeydown(event: KeyboardEvent): void {
    const { key } = event;
    const direction = FORWARD_KEYS.includes(key) ? 1 : BACK_KEYS.includes(key) ? -1 : 0;
    if (!direction && key !== 'Home' && key !== 'End') return;
    event.preventDefault();
    if (this.field.disabled()) return;
    const before = this.values();
    const last = Math.max(0, before.length - 1);
    let next: readonly number[];
    if (key === 'Home') next = this.move(this.min(), 0);
    else if (key === 'End') next = this.move(this.max(), last);
    else {
      const steps = event.shiftKey || key.startsWith('Page') ? 10 : 1;
      next = this.move((before[this.moved] ?? this.min()) + direction * steps * this.step(), this.moved);
    }
    this.commit(before, next);
  }

  protected onPointerdown(event: PointerEvent): void {
    const target = event.target as HTMLElement;
    target.setPointerCapture(event.pointerId);
    event.preventDefault();
    const before = this.values();
    if (this.thumbs().some(thumb => thumb.nativeElement === target)) {
      target.focus();
      this.slide = { before, grip: event.clientX - target.getBoundingClientRect().left };
      return;
    }
    this.slide = { before, grip: this.thumbWidth() / 2 };
    if (this.field.disabled()) return;
    const value = this.valueAt(event, this.slide.grip);
    const distances = before.map(one => Math.abs(one - value));
    this.move(value, Math.max(0, distances.indexOf(Math.min(...distances))));
  }

  protected onPointermove(event: PointerEvent): void {
    if (this.slide && !this.field.disabled()) this.move(this.valueAt(event, this.slide.grip), this.moved);
  }

  protected onPointerup(event: PointerEvent): void {
    const { slide } = this;
    if (!slide) return;
    (event.target as HTMLElement).releasePointerCapture(event.pointerId);
    this.slide = undefined;
    if (!this.field.disabled()) this.commit(slide.before, this.values());
  }

  private thumbWidth(): number {
    return this.thumbs()[0]!.nativeElement.offsetWidth;
  }

  /** The value under a pointer that holds the thumb at `grip` from its start. */
  private valueAt(event: PointerEvent, grip: number): number {
    const { left, width } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const room = width - this.thumbWidth();
    if (room <= 0) return this.min();
    return this.min() + ((event.clientX - left - grip) / room) * (this.max() - this.min());
  }

  /** Gives the thumb `index` a value and answers all of them. A thumb that passes another takes its place. */
  private move(value: number, index: number): readonly number[] {
    const next = stopOnScale(value, this.step(), this.min(), this.max());
    const values = [...this.values()];
    values[index] = next;
    values.sort((a, b) => a - b);
    this.moved = values.indexOf(next);
    if (String(values) === String(this.values())) return values;
    this.thumbs()[this.moved]?.nativeElement.focus();
    this.model.set((values.length === 1 ? values[0] : values) as T);
    this.field.emitFormInput();
    return values;
  }

  private commit(before: readonly number[], after: readonly number[]): void {
    if (String(before) === String(after)) return;
    this.changed.emit();
    this.field.emitFormChange();
  }
}
