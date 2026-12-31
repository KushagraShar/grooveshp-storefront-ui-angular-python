import { booleanAttribute, Component, computed, inject, input, model, output, signal, viewChild } from '@angular/core';
import { useEventListener } from '@core/browser';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { FORM } from '@ui/core/form-field';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import type { InputProps } from '@ui/input/input';
import { useAfterPress } from '@app/composables/use-after-press';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import {
  holdsNumber,
  houseNumberIn,
  isSameAddress,
  joinStreetNumber,
  NO_STREET_NUMBER,
  numberAndTail,
  replaceRest,
  singleSpaced,
  splitKnownStreetNumber,
  STREET_LINE_MAX_LENGTH,
  STREET_NUMBER_MAX_LENGTH,
  takeNumberOut,
} from '@app/utils/street-number';
import type { MovedRest } from '@app/utils/street-number';
import { MESSAGES } from './street-input.i18n';

/** The `inputType`s that put a text in whole. An autofill and a script have none. */
const WHOLE_VALUE_INPUTS: ReadonlySet<string> = new Set(['insertFromPaste', 'insertFromDrop', 'insertReplacementText']);

/**
 * The one field a street and its number are typed in, for every design, with
 * its label and its error. Browsers hold "Ερμού 12Α" as one line and HTML has
 * no autofill token for a house number, so two fields stayed empty for many
 * Greek addresses.
 *
 * The API, the couriers and the documents keep the two apart, so the form
 * does too: `modelValue` is the street and `streetNumber` the number, split
 * from the line on every change (`splitStreetNumber`).
 *
 * A line whose number cannot be told apart leaves it blank, and the form's own
 * rule refuses it under `numberName`. That is this field's to say, and sooner
 * than the form says what is wrong (`ui-form`: at the press of its button): once
 * the line is left, so that a number it finds itself needs no second press. It asks for
 * the number, in an input of its own when the line holds a digit (filled in
 * when the line can mean only one: `houseNumberIn`), and offers to say that the
 * street has none (`NO_STREET_NUMBER`), which keeps the line as it is.
 *
 * A number found inside the line leaves the street, or an address would say it
 * twice. What follows it ("ορ. 3") moves to the form's second address line,
 * and off this one, once the shopper is done with the number; it is taken back
 * when the line is about another address, or has another such text. A form without a
 * second line keeps it with the number ("12 ορ. 3"), so it is printed as it
 * was typed, and the number's input holds all of it. Once done, a number
 * corrected there takes the old one's place in the line and keeps what follows
 * it. Nothing is rewritten while it is typed.
 */
@Component({
  selector: 'app-form-street-input',
  imports: [UiCheckbox, UiFormField, UiInput],
  host: { 'data-host': '' },
  templateUrl: './street-input.html',
})
export class FormStreetInput {
  readonly label = input.required<string>();

  /** The street's name in the form. */
  readonly name = input.required<string>();

  /** The number's name in the form, whose errors show here too. */
  readonly numberName = input.required<string>();

  /** The second address line's name in the form, for one that has it (`[(addressLine2)]`). */
  readonly addressLine2Name = input<string>();

  readonly required = input(false, { transform: booleanAttribute });
  readonly size = input<InputProps['size']>();
  readonly icon = input<string>();
  readonly modelValue = input<string, string | undefined>('', { transform: orDefault('') });
  readonly modelValueChange = output<string>();
  readonly streetNumber = input<string, string | undefined>('', { transform: orDefault('') });
  readonly streetNumberChange = output<string>();
  readonly addressLine2 = input<string, string | undefined>('', { transform: orDefault('') });
  readonly addressLine2Change = output<string>();

  /** What this field put on the second line, for a form that keeps that line longer than it draws this field. */
  readonly movedRest = model<MovedRest | null>(null);

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;
  protected readonly STREET_LINE_MAX_LENGTH = STREET_LINE_MAX_LENGTH;
  protected readonly String = String;

  private readonly numberInput = viewChild<UiInput>('numberInputRef');

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Form/StreetInput', MESSAGES);
    const form = inject(FORM, { optional: true });
    const { pressing, afterPress } = useAfterPress();
    /** The line as the shopper sees it. */
    const line = signal('');
    /** What the shopper answered when asked, as typed: the number, `NO_STREET_NUMBER`, or '' for no answer yet. */
    const answer = signal('');
    const answered = computed(() => singleSpaced(answer()));
    const withoutNumber = computed(() => answered() === NO_STREET_NUMBER);
    /** The question stays on screen while its answer is what is sent. */
    const asked = signal(false);
    // The answered number was a part of the line: it goes when the line loses it.
    let answerFromLine = false;
    // The line a guess was last offered for: once cleared, it is not put back.
    let guessedFor = '';
    // Nothing is filled in or moved while the shopper types: "Ερμού 12 ο" is on its
    // way to "ορ. 3", and the error of the line before may still be there.
    let typing = false;
    // What this field put on the second address line, taken back with the address it
    // came with, as last left. The model of it reads the last render's, as above.
    let moved = this.movedRest();
    const remember = (next: MovedRest | null) => {
      moved = next;
      this.movedRest.set(next);
    };
    // The courier's suggestion moves such a text too.
    watch(this.movedRest, (outside) => {
      moved = outside;
    });
    // The line around the number the shopper was done with: what a correction in
    // the number's input keeps.
    let settled: { street: string; tail: string } | null = null;
    // The number that came with the address (a saved one, the courier's
    // suggestion): it stays the number while the line still ends in it.
    let known = '';
    // The last pair this field wrote. The models changing to it is our own output
    // coming back; anything else is an address written from outside.
    let written = { street: '', streetNumber: '' };
    const errorOf = (name: string) => form?.errors().find((error) => error.name === name)?.message;
    /** The street is there and its number is not: what the form refuses is ours to ask. */
    const numberMissing = computed(() => /\p{L}/u.test(this.modelValue()) && !this.streetNumber().trim());
    /** The shopper has been done with the line once: from then on a missing number is asked for. */
    const left = signal(false);
    const asksForNumber = computed(() => numberMissing() && (left() || Boolean(errorOf(this.numberName()))));
    const asking = computed(() => asked() || asksForNumber());
    const holdsDigit = computed(() => /\d/.test(line()));
    // The number carries what follows it where there is no second line, so its limit is about that text.
    const restTooLong = computed(
      () => this.streetNumber().length > STREET_NUMBER_MAX_LENGTH && Boolean(errorOf(this.numberName())),
    );
    const error = computed(() => {
      const ofStreet = errorOf(this.name());
      if (ofStreet) return ofStreet;
      if (asksForNumber()) return t(holdsDigit() ? 'number_unclear' : 'number_missing');
      return restTooLong()
        ? t('validation.street_number.too_long_with_rest', { max: STREET_NUMBER_MAX_LENGTH })
        : errorOf(this.numberName());
    });
    // Never compared with the models first: they still read the values of the last
    // render, so a line cleared and filled again in one task would look unchanged.
    const write = (next: { street: string; streetNumber: string }) => {
      written = next;
      this.modelValueChange.emit(next.street);
      this.streetNumberChange.emit(next.streetNumber);
    };
    /**
     * Takes the line apart. The pair is written before this returns: a form
     * filler dispatches `input` and `change` in one task, and the form validates
     * on `change`.
     */
    function take(value: string) {
      const text = singleSpaced(value);
      line.set(value);
      if (!text) {
        guessedFor = '';
        putRest(null);
      }
      if (!text || (answerFromLine && !holdsNumber(text, answered()))) setAnswer('');
      const parts = splitKnownStreetNumber(text, known);
      asked.set(Boolean(text) && !parts && (asking() || answered() !== ''));
      if (parts) return write(parts);
      const taken = takeNumberOut(text, answered());
      write({ street: taken?.street ?? text, streetNumber: taken?.numberAndRest ?? answered() });
    }
    function setAnswer(value: string) {
      answer.set(value);
      answerFromLine = answered() !== '' && holdsNumber(line(), answered());
    }
    watch(
      [this.modelValue, this.streetNumber],
      () => {
        const outside = { street: this.modelValue(), streetNumber: this.streetNumber() };
        if (outside.street === written.street && outside.streetNumber === written.streetNumber) return;
        written = outside;
        settled = null;
        // The courier's spelling of the same address: what was moved is still its own.
        if (moved && isSameAddress(joinStreetNumber(outside.street, outside.streetNumber), moved.from))
          remember({ ...moved, from: outside });
        const none = outside.streetNumber === NO_STREET_NUMBER;
        known = none ? '' : singleSpaced(outside.streetNumber);
        line.set(joinStreetNumber(outside.street, outside.streetNumber));
        setAnswer(none ? NO_STREET_NUMBER : '');
        asked.set(none);
        // A line stored whole, with no number beside it.
        if (!outside.streetNumber.trim()) take(line());
      },
      { immediate: true },
    );
    /** Validated with the street: an error on either is this field's. */
    const errorPattern = computed(() => new RegExp(`^${this.numberName()}$`));
    // The form resolves an error to an input by its name (to show Django's, to
    // scroll to the first): the number's is this one.
    watch(
      () => form?.inputs()[this.name()],
      (input) => {
        if (input) form?.registerInput(this.numberName(), { id: input.id });
      },
      { immediate: true },
    );
    function onInput(event: Event) {
      leftFor = null;
      const { value } = event.target as HTMLInputElement;
      const inputType = event instanceof InputEvent ? event.inputType : '';
      // Another line, not a correction of this one: what was answered was about the other.
      typing = inputType !== '' && !WHOLE_VALUE_INPUTS.has(inputType);
      settled = null;
      const replaced =
        value !== line() && (!typing || (inputType === 'insertText' && value.charAt(0) !== line().charAt(0)));
      if (replaced) {
        setAnswer('');
        asked.set(false);
        guessedFor = '';
        // An autofill, or a script: another address. What the shopper types or
        // pastes can be a correction, and is judged when the line is left.
        if (!inputType) putRest(null);
      }
      take(value);
    }
    /** The shopper is done with the line: a number found in it settles the question. */
    function onChange() {
      typing = false;
      // A question that came or went now would move what is being pressed away
      // from under the press (`useAfterPress`).
      afterPress(() => {
        if (asked()) moveRest();
        else setAnswer('');
        if (asksForNumber()) offerGuess();
        if (moved) {
          if (isSameAddress(line(), moved.from)) remember({ ...moved, from: written });
          else putRest(null);
        }
        left.set(true);
      });
    }
    const answerWith = (value: string) => {
      setAnswer(value);
      take(line());
      form?.emit({ type: 'change', name: this.name() });
    };
    /**
     * The number taken away, or said not to exist, after one was settled: the line
     * is not split again, or one a correction made splittable ("Ερμού 12") would
     * answer for the shopper.
     */
    const answerSettled = (value: string) => {
      if (!settled) return answerWith(value);
      setAnswer(value);
      asked.set(true);
      write({ street: singleSpaced(line()), streetNumber: answered() });
      form?.emit({ type: 'change', name: this.name() });
    };
    function answerNoNumber(none: boolean) {
      answerSettled(none ? NO_STREET_NUMBER : '');
    }
    // A correction of a settled number replaces it: the street never holds it.
    const onNumberInput = (value: string) => {
      if (!settled || !singleSpaced(value)) return answerSettled(value);
      setAnswer(value);
      asked.set(true);
      write({ street: settled.street, streetNumber: answered() });
      form?.emit({ type: 'change', name: this.name() });
    };
    /** The shopper is done with the number: its input may go, once the press that left it is let go of. */
    function onNumberChange() {
      afterPress(settleNumber);
    }
    const settleNumber = () => {
      if (!settled) return moveRest();
      let number = answered();
      // Emptied: the old number is still the one a new one takes the place of.
      if (!number) return;
      // A number typed alone keeps what followed the old one.
      const typed = numberAndTail(number);
      if (!number.includes(' ') || typed.number === number) number += settled.tail;
      line.set(`${settled.street} ${number}`);
      // As for any line that has had its guess: what the shopper wrote stays.
      guessedFor = line();
      // With a second line, what follows the number stays in the line, to move.
      setAnswer(this.addressLine2Name() && typed.number ? typed.number : number);
      write({ street: settled.street, streetNumber: answered() });
      // The same address, corrected: what was moved stays with it.
      if (moved) remember({ ...moved, from: written });
      form?.emit({ type: 'change', name: this.name() });
      moveRest();
    };
    /**
     * The shopper is done with the number: what follows it in the line goes to the
     * second address line, if the form has one. Without one it is sent with the
     * number, and the number's input holds both.
     */
    const moveRest = () => {
      const taken = takeNumberOut(line(), answered());
      if (!taken) {
        settled = null;
        return;
      }
      if (!this.addressLine2Name()) {
        // What follows the answered number in the line, or, for an answer that
        // holds it already, what follows its own number.
        const tail = taken.rest
          ? taken.numberAndRest.slice(answered().length)
          : numberAndTail(taken.numberAndRest).tail;
        setAnswer(taken.numberAndRest);
        settled = { street: taken.street, tail };
        return;
      }
      settled = { street: taken.street, tail: '' };
      if (!taken.rest) return;
      putRest({ rest: taken.rest, from: { street: taken.street, streetNumber: answered() } });
      take(`${taken.street} ${answered()}`);
      // The line without that text has had its guess too: emptied, it stays so.
      guessedFor = line();
      if (tabbed) requestAnimationFrame(focusSecondLine);
    };
    /** Puts a text on the second address line in place of what this field put there before; null only takes that back. */
    const putRest = (next: MovedRest | null) => {
      if (!this.addressLine2Name()) return;
      const held = this.addressLine2();
      const put = replaceRest(next, moved, held);
      remember(put.moved);
      if (put.addressLine2 === held) return;
      this.addressLine2Change.emit(put.addressLine2);
      form?.emit({ type: 'change', name: this.addressLine2Name()! });
    };
    // The question comes only after the line is judged, when Tab (or a phone's
    // "next", which sends no key) has already taken the focus past the place it
    // appears in. The number's input takes it back, unless the shopper has since
    // done anything else: pressed somewhere, typed, or had the line filled.
    let leftFor: Element | null = null;
    useEventListener(
      ['mousedown', 'keydown'],
      () => {
        leftFor = null;
      },
      { capture: true },
    );
    /** Remembers where the focus went when it left the line for a control after it. */
    const onBlur = (event: FocusEvent) => {
      const to = event.relatedTarget;
      leftFor =
        !pressing() &&
        to instanceof Element &&
        (event.target as Element).compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING
          ? to
          : null;
      // The question can be drawn between `change` and `blur`, before this is
      // known, and the focus lands only after this handler.
      if (leftFor) {
        setTimeout(() => {
          const input = this.numberInput()?.inputRef();
          if (input && leftFor && document.activeElement === leftFor) input.focus();
        });
      }
    };
    watch(
      () => this.numberInput()?.inputRef(),
      (input) => {
        if (!input) return;
        if (leftFor && document.activeElement === leftFor) input.focus();
        leftFor = null;
      },
      { flush: 'post' },
    );
    // Tab can be on its way to the question, which goes once it is answered: the
    // focus would be nowhere, so it goes on to the field that was just filled.
    let tabbed = false;
    function onKeydown(event: KeyboardEvent) {
      tabbed = event.key === 'Tab' && !event.shiftKey;
    }
    const focusSecondLine = () => {
      const id = form?.inputs()[this.addressLine2Name() ?? '']?.id;
      if (id && document.activeElement === document.body) document.getElementById(id)?.focus();
    };
    function offerGuess() {
      if (guessedFor === line()) return;
      guessedFor = line();
      const number = houseNumberIn(line());
      if (!number) return;
      answerWith(number);
      moveRest();
    }
    watch(asksForNumber, (asks) => {
      if (asks && !typing) offerGuess();
    });
    return {
      t,
      line,
      answer,
      answered,
      withoutNumber,
      asking,
      holdsDigit,
      error,
      errorPattern,
      onInput,
      onChange,
      answerNoNumber,
      onNumberInput,
      onNumberChange,
      onBlur,
      onKeydown,
    };
  });
}
