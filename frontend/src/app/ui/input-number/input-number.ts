import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, viewChild } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiButton } from '../button/button';
import type { ButtonOptions } from '../button/button';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { controlValue } from '../core/control-value';
import { UiDynamic } from '../core/dynamic';
import { useFieldGroup } from '../core/field-group';
import { UiFieldValue } from '../core/field-value';
import { hiddenFormField, useFormField } from '../core/form-field';
import { UiHiddenInput } from '../core/hidden-input';
import { useLocale } from '../core/locale';
import { addExactly, clamp, numberText, snapToStep } from '../core/numbers';
import type { NumberTextOptions } from '../core/numbers';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/input-number';
import { usePressAndHold } from './press-and-hold';

/** The steps a key counts. */
const KEY_STEPS: Readonly<Record<string, number>> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 };

/**
 * A number, typed as the visitor's language writes it, or counted by the buttons, the arrow keys and the wheel. The model
 * has it once the field is left, or at Enter; a number out of bounds is then the nearest that is allowed.
 */
@Component({
  selector: 'ui-input-number',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiDynamic, UiFieldValue, UiHiddenInput],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './input-number.html',
})
export class UiInputNumber {
  protected readonly Button = UiButton;

  readonly id = input<string>();
  readonly name = input<string>();
  readonly placeholder = input<string>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  /** Keeps its size of text on every screen, a phone's too. */
  readonly fixed = input<boolean>();
  readonly required = input<boolean>();
  readonly disabled = input<boolean>();
  readonly min = input<number>();
  readonly max = input<number>();
  readonly step = input(1, { transform: orDefault(1) });
  /** Whether a number between two steps becomes the nearest of them. */
  readonly stepSnapping = input(true, { transform: orDefault(true) });
  /** Keeps a typed number that is out of bounds, for the form to say so. */
  readonly allowInvalid = input<boolean>();
  readonly disableWheelChange = input<boolean>();
  readonly formatOptions = input<NumberTextOptions>();
  /** The language the number is written in; that of the page by default. */
  readonly locale = input<string>();
  /** The button for one more: its props, or `false` for none. */
  readonly increment = input(true, { transform: orDefault<boolean | ButtonOptions>(true) });
  readonly decrement = input(true, { transform: orDefault<boolean | ButtonOptions>(true) });
  readonly incrementDisabled = input<boolean>();
  readonly decrementDisabled = input<boolean>();
  readonly modelValue = input<number | null>();
  readonly modelValueChange = output<number | undefined>();
  readonly blurred = output();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the input itself, not for the box around it. */
  readonly rootAttrs = input<RootAttrs>();

  private readonly config = useAppConfig();
  private readonly page = useLocale();
  protected readonly t = this.page.t;
  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }));
  private readonly fieldGroup = useFieldGroup();
  private readonly control = viewChild<ElementRef<HTMLInputElement>>('control');

  private readonly model = controlValue<number | null | undefined>(this.modelValue, this.modelValueChange, () => undefined);
  protected readonly value = computed(() => {
    const value = this.model();
    return value === null || Number.isNaN(value) ? undefined : value;
  });
  protected readonly text = computed(() => numberText(this.locale() ?? this.page.code(), this.formatOptions()));
  protected readonly written = computed(() => {
    const value = this.value();
    return value === undefined ? '' : this.text().format(value);
  });

  private readonly controlSize = computed(() => this.size() ?? this.fieldGroup.size() ?? this.field.size());
  private readonly more = this.useStepButton('increment', 1, () => this.increment(), () => !!this.incrementDisabled());
  private readonly fewer = this.useStepButton('decrement', -1, () => this.decrement(), () => !!this.decrementDisabled());
  protected readonly buttons = computed(() => [this.more(), this.fewer()].filter(button => button !== undefined));

  protected readonly controlAttrs = computed(() => ({ ...this.rootAttrs(), ...this.field.ariaAttrs() }));
  protected readonly styles = componentTheme('inputNumber', theme, () => ({
    color: this.field.color(),
    variant: this.variant(),
    size: this.controlSize(),
    highlight: this.field.highlight(),
    fixed: this.fixed(),
    orientation: 'horizontal',
    fieldGroup: this.fieldGroup.orientation(),
    increment: !!this.increment(),
    decrement: !!this.decrement(),
  }));

  /** Refuses a key that no number has at that place. */
  protected onBeforeInput(event: InputEvent): void {
    if (event.isComposing || /^(delete|history)/.test(event.inputType)) return;
    const { value, selectionStart, selectionEnd } = event.target as HTMLInputElement;
    const next = value.slice(0, selectionStart ?? undefined) + (event.data ?? '') + value.slice(selectionEnd ?? undefined);
    if (!this.text().isBegun(next, this.allowInvalid() ? undefined : this.min())) event.preventDefault();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    const steps = KEY_STEPS[event.key];
    if (steps) this.count(steps);
    else if (event.key === 'Home') this.goTo(this.min());
    else if (event.key === 'End') this.goTo(this.max());
    else {
      if (event.key === 'Enter') this.takeTyped();
      return;
    }
    event.preventDefault();
  }

  protected onWheel(event: WheelEvent): void {
    if (this.disableWheelChange() || event.target !== document.activeElement || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    this.count(Math.sign(event.deltaY));
  }

  protected onBlur(): void {
    this.takeTyped();
    this.field.emitFormBlur();
    this.blurred.emit();
  }

  private useStepButton(slot: 'increment' | 'decrement', direction: 1 | -1, options: () => boolean | ButtonOptions, isBlocked: () => boolean) {
    const isAtEnd = computed(() => {
      const value = this.value();
      return value !== undefined && (this.next(value, direction) - value) * direction <= 0;
    });
    const isDisabled = () => this.field.disabled() || isBlocked() || isAtEnd();
    const { isPressed, press } = usePressAndHold(() => this.count(direction), isDisabled);
    return computed(() => {
      const own = options();
      if (!own) return undefined;
      const props = {
        'icon': this.config.ui.icons[direction > 0 ? 'plus' : 'minus'],
        'color': this.field.color(),
        'size': this.controlSize(),
        'variant': 'link',
        'aria-label': this.t(`inputNumber.${slot}`),
        ...(typeof own === 'object' && own),
        'disabled': isDisabled(),
        'tabindex': -1,
        'data-disabled': isDisabled() ? '' : undefined,
        'data-pressed': isPressed() ? 'true' : undefined,
        'style': isPressed() ? 'user-select: none' : undefined,
        'onPointerdown': press,
        // A finger held down asks for the browser's menu.
        'onContextmenu': (event: Event) => event.preventDefault(),
      };
      return { slot, props };
    });
  }

  /** Counts on from what is in the field, which may be typed and not taken yet. The field takes the focus, so the keys go on from there. */
  private count(steps: number): void {
    this.control()?.nativeElement.focus();
    if (this.field.disabled()) return;
    const typed = this.text().parse(this.control()?.nativeElement.value ?? '');
    if (Number.isNaN(typed)) return this.set(this.allowed(this.min() ?? 0));
    const next = this.next(typed, steps);
    if ((next - typed) * steps >= 0) this.set(next);
  }

  private goTo(end: number | undefined): void {
    if (end !== undefined) this.set(this.allowed(end));
  }

  private takeTyped(): void {
    const control = this.control()!.nativeElement;
    const typed = this.text().parse(control.value);
    if (Number.isNaN(typed)) this.set(undefined);
    else this.set(this.allowInvalid() ? this.rounded(typed) : this.allowed(typed));
    // What was typed may say the same number in another way.
    control.value = this.written();
  }

  private set(value: number | undefined): void {
    if (value === this.value()) return;
    this.model.set(value);
    // Written at once: the next key counts on from this text, and may come before Angular draws it.
    this.control()!.nativeElement.value = this.written();
    this.field.emitFormChange();
    this.field.emitFormInput();
  }

  /** The number `steps` away. From between two steps, the first goes to the nearest of them in that direction. */
  private next(from: number, steps: number): number {
    const step = this.step();
    const direction = Math.sign(steps);
    let start = from;
    let left = steps;
    if (this.stepSnapping()) {
      const snapped = snapToStep(from, step, this.min(), this.max());
      if (snapped !== from) {
        start = Math.sign(snapped - from) === direction ? snapped : addExactly(snapped, direction * step);
        left -= direction;
      }
    }
    return this.allowed(addExactly(start, left * step));
  }

  private allowed(value: number): number {
    const [min, max] = [this.min(), this.max()];
    return this.rounded(this.stepSnapping() ? snapToStep(value, this.step(), min, max) : clamp(value, min, max));
  }

  /** As many decimals as are written. */
  private rounded(value: number): number {
    return this.text().parse(this.text().format(value));
  }
}
