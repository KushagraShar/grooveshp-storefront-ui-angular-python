/** Between tooltips of the page: one is open at a time, and right after one the next opens without a wait. */

/** How long the pointer rests on a trigger before its tooltip opens. */
export const TOOLTIP_DELAY = 700;
/** How long after a tooltip closed the next one opens at once. */
const SKIP_DELAY = 300;

let closeCurrent: (() => void) | undefined;
let isQuick = false;
let timer: ReturnType<typeof setTimeout> | undefined;

export const tooltips = {
  /** Whether the next one opens without a wait. */
  get isQuick(): boolean {
    return isQuick;
  },
  /** The pointer is on its way from a trigger to its tooltip: what it passes over does not open. */
  inTransit: false,

  opened(close: () => void): void {
    if (closeCurrent !== close) closeCurrent?.();
    closeCurrent = close;
    clearTimeout(timer);
    isQuick = true;
  },

  closed(close: () => void): void {
    if (closeCurrent === close) closeCurrent = undefined;
    clearTimeout(timer);
    timer = setTimeout(() => { isQuick = false; }, SKIP_DELAY);
  },
};
