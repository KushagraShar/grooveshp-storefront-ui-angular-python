import { runAll } from './dom';
import { addFocusGuards, openFocusScope } from './focus-scope';
import type { FocusHandlers } from './focus-scope';
import { hideOthers } from './hide-others';
import { openLayer } from './layers';
import type { LayerHandlers } from './layers';
import { lockScroll } from './scroll-lock';

/** A panel that leaves the page behind it in use: a popover, a dialog that is not modal. */
export interface PagePanel {
  handlers: () => LayerHandlers & FocusHandlers;
  close: () => void;
  /** What gets the focus back, unless the visitor has gone on to something else. */
  opener: HTMLElement | undefined;
}

/** Opens such a panel: its layer, and the focus that moves into it and back. Returns what closes it. */
export function openBesidePage(element: HTMLElement, { handlers, close, opener }: PagePanel): () => void {
  let usedOutside = false;
  let pressedOutside = false;
  const steps = [
    openLayer(element, {
      dismiss: close,
      handlers: () => {
        const own = handlers();
        return {
          ...own,
          onInteractOutside: (event) => {
            own.onInteractOutside?.(event);
            const { type } = event.detail.originalEvent;
            if (!event.defaultPrevented) {
              usedOutside = true;
              if (type === 'pointerdown') pressedOutside = true;
            }
            // The opener closes it by its own click, and the focus that a press moves is not a second reason.
            if (opener?.contains(event.target as Node) || (type === 'focusin' && pressedOutside)) event.preventDefault();
          },
        };
      },
    }),
    openFocusScope(element, {
      loop: true,
      handlers: () => ({ ...handlers(), onCloseAutoFocus: event => giveFocusBack(event, handlers(), usedOutside ? undefined : opener) }),
    }),
  ];
  return () => runAll(steps.toReversed());
}

/**
 * Opens a list that takes the page over: until it is closed nothing else can be pressed, scrolled or read out. Returns what
 * closes it.
 */
export function openOverPage(element: HTMLElement, { handlers, close, opener }: PagePanel): () => void {
  const steps = [
    openLayer(element, {
      blocksPage: true,
      dismiss: close,
      handlers: () => ({ ...handlers(), onFocusOutside: event => event.preventDefault() }),
    }),
    openFocusScope(element, {
      trapped: () => true,
      handlers: () => ({ ...handlers(), onCloseAutoFocus: event => giveFocusBack(event, handlers(), opener) }),
    }),
    lockScroll(),
    hideOthers(element),
    addFocusGuards(),
  ];
  return () => runAll(steps.toReversed());
}

/** Gives the focus to `opener` as a panel closes, unless the caller has seen to it. */
export function giveFocusBack(event: Event, { onCloseAutoFocus }: FocusHandlers, opener: HTMLElement | undefined): void {
  onCloseAutoFocus?.(event);
  if (event.defaultPrevented) return;
  event.preventDefault();
  opener?.focus();
}
