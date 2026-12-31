import { computed, signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { CHECKOUT_STEP_FORM_ID } from '@app/utils/checkout-order';
import type { CheckoutStep } from '@app/utils/checkout-order';
import { onHydrated } from './on-hydrated';

/**
 * How the checkout page moves forward, in every design: a native `submit` of
 * the active step's form, whoever asks for it (the page's button, Enter in a
 * field, the stepper, the retry of the failure and the stock alert). The step's form validates
 * and says what follows (its `submitted` and `errored` outputs), so no way
 * forward goes
 * round its rules.
 *
 * A native event, never a call into the form: Facebook's and Instagram's in-app
 * browsers save what a shopper typed only when they see the event.
 */
export function useCheckoutStepForm(currentStep: WritableSignal<number>) {
  const formId = computed(() => CHECKOUT_STEP_FORM_ID[currentStep() as CheckoutStep]);
  const live = signal(false);
  onHydrated(() => {
    live.set(true);
  });

  /**
   * What makes the page's button, which is outside the form, its submit
   * button. Not before the page has hydrated: with nothing listening yet, a
   * submit would post the shopper's details to the page and reload it.
   */
  const submitButton = computed(() => ({
    type: live() ? ('submit' as const) : ('button' as const),
    form: formId(),
  }));

  /** Submits the step from anything that is not its button. */
  function submitStep() {
    const form = document.getElementById(formId());
    // A step can show a retry prompt in place of its form.
    if (form instanceof HTMLFormElement) form.requestSubmit();
  }

  /**
   * A step picked on the stepper: a jump back is free (its checks passed
   * already), one forward submits the active step like the button does.
   */
  function onStepSelect(target: number | string | undefined) {
    if (typeof target !== 'number' || target === currentStep()) return;
    if (target < currentStep()) currentStep.set(target);
    else submitStep();
  }

  return { submitButton, submitStep, onStepSelect };
}
