import { signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { onDestroy } from '@core/lifecycle';
import { listen, runAll } from '../core/overlay/dom';

const HOLD_DELAY = 400;
const REPEAT_INTERVAL = 60;
/** A finger that moves farther is scrolling. */
const TOUCH_TOLERANCE = 10;

/**
 * Runs `step` for a press on a button, and again and again while the button is held. A mouse steps as it goes down, a
 * finger once it is lifted, since it may be there to scroll the page.
 */
export function usePressAndHold(step: () => void, isDisabled: () => boolean): { isPressed: Signal<boolean>; press: (event: PointerEvent) => void } {
  const isPressed = signal(false);
  let release: (() => void) | undefined;

  function press(event: PointerEvent): void {
    if (event.button !== 0 || release || isDisabled()) return;
    event.preventDefault();
    const { pointerId, clientX, clientY } = event;
    const isMouse = event.pointerType === 'mouse';
    let timer: ReturnType<typeof setTimeout>;
    let hasStepped = isMouse;

    const repeat = () => {
      if (isDisabled()) return release?.();
      hasStepped = true;
      step();
      timer = setTimeout(repeat, REPEAT_INTERVAL);
    };
    const samePointer = (handler: (event: PointerEvent) => void) => (other: PointerEvent) => {
      if (other.pointerId === pointerId) handler(other);
    };
    const stops = [
      listen(window, 'pointermove', samePointer((moved) => {
        if (!isMouse && Math.hypot(moved.clientX - clientX, moved.clientY - clientY) > TOUCH_TOLERANCE) release?.();
      })),
      listen(window, 'pointerup', samePointer(() => {
        release?.();
        if (!hasStepped && !isDisabled()) step();
      })),
      listen(window, 'pointercancel', samePointer(() => release?.())),
    ];
    release = () => {
      clearTimeout(timer);
      runAll(stops);
      isPressed.set(false);
      release = undefined;
    };
    isPressed.set(true);
    if (isMouse) step();
    timer = setTimeout(repeat, HOLD_DELAY);
  }

  onDestroy(() => release?.());
  return { isPressed: isPressed.asReadonly(), press };
}
