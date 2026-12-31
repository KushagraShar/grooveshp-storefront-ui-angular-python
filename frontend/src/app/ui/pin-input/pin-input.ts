import { ChangeDetectionStrategy, Component, ElementRef, computed, input, model, signal, viewChildren } from '@angular/core';
import { focusIntent, focusTarget } from '../core/arrow-navigation';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiFieldValue } from '../core/field-value';
import { hiddenFormField, staysWithin, useFormField } from '../core/form-field';
import { UiHiddenInput } from '../core/hidden-input';
import { useLocale } from '../core/locale';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/pin-input';

/** A code typed into one box per character, which the model holds as a list. */
@Component({
  selector: 'ui-pin-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiFieldValue, UiHiddenInput],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './pin-input.html',
})
export class UiPinInput<T extends string | number = string> {
  readonly id = input<string>();
  readonly name = input<string>();
  readonly length = input(5, { transform: orDefault(5) });
  /** `number` takes digits alone, and gives numbers. */
  readonly type = input('text', { transform: orDefault<'text' | 'number'>('text') });
  /** A code the browser may know, from a message: its boxes are filled in order, without a gap. */
  readonly otp = input<boolean>();
  readonly placeholder = input('', { transform: orDefault('') });
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  /** Keeps its size of text on every screen, a phone's too. */
  readonly fixed = input<boolean>();
  readonly disabled = input<boolean>();
  readonly modelValue = model<(T | undefined)[]>([]);
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly locale = useLocale();
  protected readonly t = this.locale.t;
  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }));
  private readonly boxes = viewChildren<ElementRef<HTMLInputElement>>('box');
  /** The boxes, in order. */
  readonly inputsRef = computed(() => this.boxes().map(box => box.nativeElement));

  protected readonly indexes = computed(() => Array.from({ length: this.length() }, (_, index) => index));
  protected readonly isNumeric = computed(() => this.type() === 'number');
  protected readonly isComplete = computed(() => this.indexes().every(index => !this.isEmpty(index)));
  protected readonly focused = signal<number | undefined>(undefined);
  protected readonly attrs = computed(() => ({ ...this.rootAttrs(), ...this.field.ariaAttrs() }));

  protected readonly styles = componentTheme('pinInput', theme, () => ({
    color: this.field.color(),
    variant: this.variant(),
    size: this.field.size(),
    highlight: this.field.highlight(),
    fixed: this.fixed(),
  }));

  protected isEmpty(index: number): boolean {
    const value = this.modelValue()[index];
    return value === undefined || value === '';
  }

  protected onInput(event: Event, index: number): void {
    const { data, isComposing } = event as InputEvent;
    if (isComposing) return;
    const box = event.target as HTMLInputElement;
    // A form filler hands the whole code to one box, and says nothing of what it typed.
    if ((data?.length ?? 0) > 1 || box.value.length >= this.length()) this.fill(box.value, index);
    else if (this.isNumeric() && /\D/.test(box.value)) box.value = box.value.replace(/\D/g, '');
    else this.put(data || box.value.slice(-1), index);
  }

  protected onComposed(event: CompositionEvent, index: number): void {
    const box = event.target as HTMLInputElement;
    const typed = event.data || box.value;
    const text = this.isNumeric() ? typed.replace(/\D/g, '') : typed;
    if (text.length > 1) this.fill(text, index);
    else if (text) this.put(text, index);
    else box.value = '';
  }

  protected onPaste(event: ClipboardEvent, index: number): void {
    event.preventDefault();
    this.fill(event.clipboardData?.getData('text') ?? '', index);
  }

  protected onKeydown(event: KeyboardEvent, index: number): void {
    if (event.isComposing) return;
    const { key } = event;
    if (key === 'Backspace') this.erase(index);
    else if (key === 'Delete') this.setAt('', index);
    else {
      const intent = key.startsWith('Page') ? undefined : focusIntent(key, 'horizontal', this.locale.dir());
      if (!intent) return;
      const reachable = this.inputsRef().slice(0, this.lastReachable() + 1);
      focusTarget(reachable, this.inputsRef()[index]!, intent, false)?.focus();
    }
    event.preventDefault();
  }

  protected onMousedown(event: MouseEvent, index: number): void {
    const last = this.lastReachable();
    if (last >= index) return;
    event.preventDefault();
    this.inputsRef()[last]?.focus();
  }

  protected onFocus({ target, relatedTarget }: FocusEvent, index: number): void {
    const last = this.lastReachable();
    if (last < index && !this.inputsRef().includes(relatedTarget as HTMLInputElement)) {
      this.inputsRef()[last]?.focus();
      return;
    }
    (target as HTMLInputElement).setSelectionRange(1, 1);
    this.focused.set(index);
  }

  /** The boxes are one field: only coming into them and leaving them counts. */
  protected onFocusMove(event: FocusEvent, type: 'blur' | 'focus'): void {
    if (staysWithin(event)) return;
    if (type === 'focus') this.field.emitFormFocus();
    else this.field.emitFormBlur();
  }

  /** The farthest box that can be gone to: a code from a message has no gap, so there it is the first empty one. */
  private lastReachable(): number {
    const gap = this.otp() ? this.indexes().findIndex(index => this.isEmpty(index)) : -1;
    return gap === -1 ? this.length() - 1 : gap;
  }

  /** One character typed: on to the next box. */
  private put(character: string, index: number): void {
    this.setAt(character, index);
    this.inputsRef()[index + 1]?.focus();
  }

  /** Empties a box; from an empty one, the box before it. */
  private erase(index: number): void {
    const filled = this.isEmpty(index) ? index - 1 : index;
    if (filled < 0) return;
    this.inputsRef()[filled]?.focus();
    this.setAt('', filled);
  }

  private setAt(character: string, index: number): void {
    const values = [...this.modelValue()];
    values[index] = this.toValue(character);
    while (values.length && values.at(-1) === '') values.pop();
    this.set(values);
  }

  /** Several characters at once, from the box `index` on; a whole code goes from the first. White space in it is dropped. */
  private fill(text: string, index: number): void {
    const characters = [...text.replace(this.isNumeric() ? /\D/g : /\s/g, '')];
    const start = characters.length >= this.length() ? 0 : index;
    const taken = characters.slice(0, this.length() - start);
    const values = [...this.modelValue()];
    taken.forEach((character, offset) => { values[start + offset] = this.toValue(character); });
    this.set(values);
    this.inputsRef()[Math.min(start + taken.length, this.length() - 1)]?.focus();
  }

  private toValue(character: string): T | undefined {
    if (!this.isNumeric()) return character as T;
    return character === '' ? undefined : Number(character) as T;
  }

  private set(values: (T | undefined)[]): void {
    this.modelValue.set(values);
    // A box may show more than its character, or the same one again.
    this.inputsRef().forEach((box, index) => { box.value = String(values[index] ?? ''); });
    this.field.emitFormInput();
    if (this.isComplete()) this.field.emitFormChange();
  }
}
