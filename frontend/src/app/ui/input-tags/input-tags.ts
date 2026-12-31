import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { focusIntent, focusTarget } from '../core/arrow-navigation';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { controlValue } from '../core/control-value';
import { useFieldGroup } from '../core/field-group';
import { hiddenFormField, useFormField } from '../core/form-field';
import { useLocale } from '../core/locale';
import { uniqueId } from '../core/overlay/dom';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/input-tags';

const DELIMITER = ',';

/**
 * A list of short texts: Enter or a comma adds what was typed, and none is taken twice. From the start of the input the
 * arrow keys go through the tags, and Backspace or Delete takes the selected one out.
 */
@Component({
  selector: 'ui-input-tags',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiIcon],
  providers: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './input-tags.html',
})
export class UiInputTags {
  readonly id = input<string>();
  readonly name = input<string>();
  readonly placeholder = input<string>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly size = input<string>();
  /** Keeps its size of text on every screen, a phone's too. */
  readonly fixed = input<boolean>();
  readonly disabled = input<boolean>();
  /** The most tags there may be. */
  readonly max = input<number>();
  /** The longest text that can be typed. */
  readonly maxLength = input<number>();
  /** Makes tags of a pasted text at once, one per part between commas. */
  readonly addOnPaste = input<boolean>();
  readonly modelValue = input<readonly string[] | null>();
  readonly modelValueChange = output<string[]>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the input itself, but for `data-slot`. */
  readonly rootAttrs = input<RootAttrs>();

  protected readonly tagId = uniqueId('tag');
  protected readonly closeIcon = useAppConfig().ui.icons['close']!;
  private readonly dir = useLocale().dir;
  protected readonly field = useFormField(() => ({
    id: this.id(), name: this.name(), size: this.size(), color: this.color(), disabled: this.disabled(),
  }));
  private readonly fieldGroup = useFieldGroup();

  private readonly model = controlValue<readonly string[] | null | undefined>(this.modelValue, this.modelValueChange, () => undefined);
  protected readonly tags = computed(() => this.model() ?? []);
  /** The tag the arrow keys are at. The focus stays in the input. */
  protected readonly selected = signal<number | undefined>(undefined);

  protected readonly inputAttrs = computed(() => {
    const { 'data-slot': _onRoot, ...attrs } = this.rootAttrs() ?? {};
    return { ...attrs, ...this.field.ariaAttrs() };
  });
  protected readonly styles = componentTheme('inputTags', theme, () => ({
    color: this.field.color(),
    variant: this.variant(),
    size: this.size() ?? this.fieldGroup.size() ?? this.field.size(),
    highlight: this.field.highlight(),
    fixed: this.fixed(),
    fieldGroup: this.fieldGroup.orientation(),
  }));

  protected onInput(event: Event): void {
    const { data, isComposing } = event as InputEvent;
    if (isComposing || data !== DELIMITER) return;
    const input = event.target as HTMLInputElement;
    input.value = input.value.replace(DELIMITER, '');
    if (!input.value.trim() || this.add(input.value)) input.value = '';
  }

  protected onPaste(event: ClipboardEvent): void {
    if (!this.addOnPaste()) return;
    event.preventDefault();
    event.clipboardData?.getData('text').split(DELIMITER).forEach(text => this.add(text));
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    const input = event.target as HTMLInputElement;
    if (event.key === 'Enter' && input.value) {
      event.preventDefault();
      if (this.add(input.value)) input.value = '';
    }
    else if (this.tags().length && this.isForTags(event, input)) event.preventDefault();
  }

  protected onBlur(): void {
    this.selected.set(undefined);
    this.field.emitFormBlur();
  }

  protected remove(index: number): void {
    this.set(this.tags().filter((_, other) => other !== index));
  }

  /** Whether a key was for the tags: one that goes through them, or takes one out. */
  private isForTags({ key }: KeyboardEvent, { selectionStart, selectionEnd }: HTMLInputElement): boolean {
    const isAtStart = selectionStart === 0 && selectionEnd === 0;
    const selected = this.selected();
    const last = this.tags().length - 1;

    if (key === 'Backspace' || key === 'Delete') {
      if (!isAtStart || (selected === undefined && key === 'Delete')) return false;
      if (selected === undefined) this.selected.set(last);
      else {
        this.remove(selected);
        // The next tag has now its place; after the last one it is the one before.
        this.selected.set(last === 0 ? undefined : Math.min(selected, last - 1));
      }
      return true;
    }

    const intent = focusIntent(key, 'horizontal', this.dir());
    if (intent && !key.startsWith('Page')) {
      if (!isAtStart || (selected === undefined && intent === 'next')) return false;
      if (selected === undefined) this.selected.set(last);
      else if (selected === last && intent === 'next') this.selected.set(undefined);
      else this.selected.set(focusTarget([...this.tags().keys()], selected, intent, false) ?? selected);
      return true;
    }
    // The caret would leave the start of the input, where the tags are gone through.
    if (key === 'ArrowUp' || key === 'ArrowDown') return selected !== undefined;
    this.selected.set(undefined);
    return false;
  }

  private add(text: string): boolean {
    const tags = this.tags();
    const max = this.max();
    if ((max && tags.length >= max) || tags.includes(text)) return false;
    this.set([...tags, text]);
    return true;
  }

  private set(tags: readonly string[]): void {
    this.model.set(tags);
    this.field.emitFormChange();
    this.field.emitFormInput();
  }
}
