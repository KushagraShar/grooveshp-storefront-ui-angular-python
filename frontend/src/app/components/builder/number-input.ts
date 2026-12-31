import { Component, computed, input, output, signal } from '@angular/core';
import { UiInputNumber } from '@ui/input-number/input-number';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { mayBeThousands, twoReadings, writtenNumber } from '@app/utils/written-number';
import { MESSAGES } from './number-input.i18n';

/** As many decimals as a merchant types; the library's own default would round them to three. With no mark for thousands, which would make "1500" the unclear "1.500". */
const FORMAT: Intl.NumberFormatOptions = { maximumFractionDigits: 10, useGrouping: false };

const KEYS = ['Enter', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'];

/**
 * The number field of the editor. The library takes the sign of the thousands
 * out of what is typed, so in Greek "1.5" would be 15 without a word: what is
 * written is read here first (`writtenNumber`), and what cannot be taken is
 * refused with the reason, the number before it kept. The library is not asked
 * about each key: it would swallow the ones it does not know, without a word too.
 */
@Component({
  selector: 'app-builder-number-input',
  imports: [UiInputNumber],
  host: { 'data-host': '' },
  templateUrl: './number-input.html',
})
export class BuilderNumberInput {
  readonly value = input.required<number | undefined>();
  readonly min = input<number>();
  readonly max = input<number>();
  readonly step = input<number>();

  /** Whether it takes whole numbers only. */
  readonly integer = input.required<boolean>();

  readonly disabled = input.required<boolean>();

  readonly update = output<number | undefined>();

  protected readonly FORMAT = FORMAT;

  protected readonly i18n = useStoreI18n('components/Builder/NumberInput', MESSAGES);
  private readonly mark = computed(
    () => new Intl.NumberFormat(this.i18n.locale()).formatToParts(0.5).find(({ type }) => type === 'decimal')!.value,
  );
  private readonly written = (value: number | undefined) =>
    value === undefined ? '' : new Intl.NumberFormat(this.i18n.locale(), FORMAT).format(value);
  protected readonly refused = signal<string | undefined>(undefined);

  /** Why what is typed is not taken, if it is not. */
  private reasonOf(typed: string, value: number | undefined): string | undefined {
    if (mayBeThousands(typed))
      return this.i18n.t(this.integer() ? 'refused.wholeUnclear' : 'refused.unclear', {
        typed,
        ...twoReadings(typed, this.mark()),
      });
    if (this.integer() && !Number.isInteger(value)) return this.i18n.t('refused.whole', { typed });
    return value === undefined ? this.i18n.t('refused.number', { typed }) : undefined;
  }

  /**
   * Puts what is typed as the library reads it, before the library reads it: at
   * the end of the typing, and before a key, a button or the wheel counts on from it.
   */
  protected read({ target, currentTarget }: Event): void {
    const input = (currentTarget as HTMLElement).querySelector('input')!;
    const typed = input.value.trim();
    if (
      typed === '' ||
      typed === this.written(this.value()) ||
      (target !== input && !(target as Element).closest('button'))
    )
      return;
    const value = writtenNumber(typed);
    this.refused.set(this.reasonOf(typed, value));
    input.value = this.written(this.refused() === undefined ? value : this.value());
  }

  protected onKey(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    // To the ends of the text, as in any field: the library would jump to the smallest and the largest number allowed.
    if (event.key === 'Home' || event.key === 'End') event.stopPropagation();
    if (KEYS.includes(event.key)) this.read(event);
  }
}
