import { Component, computed, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { nextRender } from '@core/lifecycle';
import { reactiveState, writableComputed } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiProgress } from '@ui/progress/progress';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiTextarea } from '@ui/textarea/textarea';
import { FEEDBACK_CATEGORIES, useFeedbackSubmit } from '@app/composables/use-feedback-submit';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './feedback-form.i18n';

// One question per field, in the order they are asked.
const STEPS = ['category', 'rating', 'message', 'name', 'email'] as const;

type Step = (typeof STEPS)[number];

/**
 * Feedback, one question at a time: what it is about, how it went, the
 * words, then optionally a name and an email. Five questions over the
 * feedback endpoint's five fields; every step asks for its own field
 * before Next lets the visitor on, and the last one sends.
 */
@Component({
  selector: 'app-feedback-form',
  imports: [UiButton, UiForm, UiFormField, UiIcon, UiInput, UiProgress, UiRadioGroup, UiSlot, UiTextarea],
  host: { 'data-host': '' },
  templateUrl: './feedback-form.html',
})
export class FeedbackForm {
  protected readonly STEPS = STEPS;

  private readonly formRef = viewChild<UiForm>('formRefRef');
  private readonly questionHeadingRef = viewChild<ElementRef<HTMLElement>>('questionHeadingRef');
  private readonly questionHeading = computed(() => this.questionHeadingRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/FeedbackForm', MESSAGES);
  protected readonly feedbackSubmit = useFeedbackSubmit({ t: this.i18n.t });
  protected readonly sent = signal(false);
  protected readonly index = signal(0);
  protected readonly step = computed<Step>(() => STEPS[this.index()]!);
  protected readonly isLast = computed(() => this.index() === STEPS.length - 1);
  protected readonly percent = computed(() => Math.round(((this.index() + 1) / STEPS.length) * 100));

  protected readonly state = reactiveState<{
    rating?: number;
    category: (typeof FEEDBACK_CATEGORIES)[number];
    message?: string;
    name?: string;
    email?: string;
  }>({
    rating: undefined,
    category: 'general',
    message: undefined,
    name: undefined,
    email: undefined,
  });

  protected readonly categoryItems = computed(() =>
    FEEDBACK_CATEGORIES.map((value) => ({ value, label: this.i18n.t(`category.${value}`) })),
  );

  // The rating is a number in the payload and a string in the radio group.
  protected readonly ratingChoice = writableComputed({
    get: () => (this.state.rating === undefined ? undefined : String(this.state.rating)),
    set: (value) => {
      this.state.rating = value === undefined ? undefined : Number(value);
    },
  });

  protected readonly ratingItems = computed(() =>
    [1, 2, 3, 4, 5].map((value) => ({
      value: String(value),
      label: String(value),
      word: this.i18n.t(`rating_words.${value}`),
    })),
  );

  // One Next at a time. Validation is async, so a second activation (a
  // double click, Enter held down) would otherwise get past it too and
  // advance from the step the first one had already left, skipping a
  // question — or send the feedback twice.
  private readonly advancing = signal(false);

  // The question is the new step: put focus on it so a screen reader reads
  // it, and a keyboard user is where the form now is rather than on a
  // button that has just gone.
  private async showStep(target: number) {
    this.index.set(target);
    await nextRender();
    this.questionHeading()?.focus();
  }

  protected async next() {
    if (this.advancing()) return;
    this.advancing.set(true);
    try {
      try {
        await this.formRef()?.validate({ name: this.step() });
      } catch {
        // `ui-form` has put the message on the field.
        return;
      }
      if (this.isLast()) {
        await this.submit();
        return;
      }
      await this.showStep(this.index() + 1);
    } finally {
      this.advancing.set(false);
    }
  }

  // Enter in a one-line field is "Next". The form's own submit would ask
  // for every field of the schema at once, which is not this step's job.
  // Enter on anything else is that control's own: a button presses, a
  // radio card chooses.
  protected onEnter(event: KeyboardEvent) {
    if (!(event.target instanceof HTMLInputElement)) return;
    // Enter that confirms an IME candidate (a Greek or CJK keyboard
    // composing a name) belongs to the composition: 229 is what browsers
    // that do not set `isComposing` report for it.
    if (event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    void this.next();
  }

  protected async back() {
    if (this.index() > 0) await this.showStep(this.index() - 1);
  }

  private async submit() {
    if (await this.feedbackSubmit.send(this.state)) this.sent.set(true);
  }

  protected again() {
    this.state.rating = undefined;
    this.state.category = 'general';
    this.state.message = undefined;
    this.state.name = undefined;
    this.state.email = undefined;
    this.index.set(0);
    this.sent.set(false);
  }
}
