import { Directive, ElementRef, afterRenderEffect, computed, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import type { Signal } from '@angular/core';
import { listen, runAll } from './dom';

/** Whether something that opens and closes is in the page: from its opening until its exit animation has ended. */
export interface Presence {
  readonly present: Signal<boolean>;
  /** The element whose animation is waited for; {@link UiPresence} sets it. */
  readonly element: ReturnType<typeof signal<HTMLElement | undefined>>;
}

const animationName = (element: HTMLElement) => getComputedStyle(element).animationName || 'none';

/**
 * Follows `open`. Closing keeps `present` true while the element, drawn with `data-state="closed"`, plays another
 * animation than it did when open; `left` runs once that is over, or at once when there is none.
 *
 * `animationstart` would come too late to know whether there is an animation (it fires after `animation-delay`), so the
 * computed style is compared instead.
 */
export function usePresence(open: () => boolean, left?: () => void): Presence {
  const element = signal<HTMLElement | undefined>(undefined);
  const leaving = linkedSignal<boolean, boolean>({
    source: open,
    computation: (isOpen, previous) => !isOpen && previous !== undefined && (previous.source || previous.value),
  });
  let animationWhenOpen = 'none';

  afterRenderEffect((onCleanup) => {
    const node = element();
    if (open()) {
      if (!node) return;
      node.style.animationFillMode = '';
      animationWhenOpen = animationName(node);
      return;
    }
    if (!leaving()) return;

    const finish = () => untracked(() => {
      // Without it the element shows in full for a frame between the end of its animation and its removal.
      if (node) node.style.animationFillMode = 'forwards';
      leaving.set(false);
      left?.();
    });
    const name = node ? animationName(node) : 'none';
    if (!node || name === 'none' || name === animationWhenOpen || getComputedStyle(node).display === 'none') {
      finish();
      return;
    }
    const ended = (event: AnimationEvent) => {
      if (event.target === node && name.includes(CSS.escape(event.animationName))) finish();
    };
    const listeners = [listen(node, 'animationend', ended), listen(node, 'animationcancel', ended)];
    onCleanup(() => runAll(listeners));
  });

  // `leaving` is read while open too: it has to see the change.
  return { present: computed(() => leaving() || open()), element };
}

/** Marks the element whose exit animation a {@link Presence} waits for. */
@Directive({ selector: '[uiPresence]' })
export class UiPresence {
  readonly presence = input.required<Presence>({ alias: 'uiPresence' });

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect((onCleanup) => {
      const presence = this.presence();
      presence.element.set(element);
      onCleanup(() => presence.element.set(undefined));
    });
  }
}
