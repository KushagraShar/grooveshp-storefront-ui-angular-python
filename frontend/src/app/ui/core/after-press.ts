import { PLATFORM_ID, inject, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { onDestroy } from '@core/lifecycle';
import { listen, runAll } from './overlay/dom';

/**
 * What may move the page waits here for a press to end. A press takes the focus, and with it whatever a field does once it
 * is left, before it is let go of; the browser sends a click only when the button is still under the finger then. What
 * waited runs as it is let go of, before that click, so a form sent by it has it all.
 *
 * A release ends a press, never a timer (a busy page runs the timer first). So do the end of a drag and the browser's own
 * menu, which can keep the release to themselves, and a key.
 */
export function useAfterPress(): { pressing: Signal<boolean>; afterPress: (task: () => void) => void } {
  const pressing = signal(false);
  let waiting: (() => void)[] = [];

  const letGo = () => {
    pressing.set(false);
    const tasks = waiting;
    waiting = [];
    runAll(tasks);
  };

  if (isPlatformBrowser(inject(PLATFORM_ID))) {
    const capture = { capture: true };
    const stops = [
      listen(window, 'mousedown', () => pressing.set(true), capture),
      ...(['mouseup', 'dragend', 'contextmenu', 'keydown'] as const).map(type => listen(window, type, letGo, capture)),
    ];
    onDestroy(() => runAll(stops));
  }

  return {
    pressing: pressing.asReadonly(),
    /** Runs `task` now, or when the press that is on is let go of. */
    afterPress: (task) => {
      if (pressing()) waiting.push(task);
      else task();
    },
  };
}
