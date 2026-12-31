import type { Signal } from '@angular/core';
import { unrefElement } from '@core/browser';
import type { ElementTarget } from '@core/browser';
import { watch } from '@core/reactivity';
import { focusPlace, goToPageTop } from '@app/utils/place-in-page';

/**
 * Where the shopper stands once the checkout shows something else, in every
 * design: another step, the online payment view, or the payment step again
 * after it. The control that was pressed left with what it stood in, and the
 * browser then drops the focus to the page's body.
 *
 * The focus goes to the open step of the stepper; the payment view takes it on
 * its own heading as it opens (`focusPlace`). The page goes to its top: on a
 * phone the button is under the summary, and the page would stay at its end.
 * Not `scrollIntoView`: the sticky header covers what it brings to the edge.
 *
 * `stepper` is a box around the page's stepper alone.
 */
export function useCheckoutPlace(
  currentStep: Signal<number>,
  awaitsOnlinePayment: Signal<boolean>,
  stepper: ElementTarget<HTMLElement>,
) {
  watch(
    [currentStep, awaitsOnlinePayment],
    ([, paying]) => {
      if (!paying) {
        const step = unrefElement(stepper)!.querySelector<HTMLElement>('[aria-current]')!;
        // The open step is a button in one stepper and plain words in the other.
        focusPlace(step.querySelector('button') ?? step);
      }
      goToPageTop();
    },
    { flush: 'post' },
  );
}
