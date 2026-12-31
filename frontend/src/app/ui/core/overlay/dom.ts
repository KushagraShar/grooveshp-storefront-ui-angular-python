import { useId } from '@core/id';

/** Small DOM helpers the overlays share. All but `uniqueId` are for the browser. */

type EventMap = WindowEventMap & DocumentEventMap & HTMLElementEventMap;

/** Adds a listener and returns what removes it. */
export function listen<K extends keyof EventMap>(
  target: EventTarget,
  type: K,
  handler: (event: EventMap[K]) => void,
  options?: AddEventListenerOptions,
): () => void {
  target.addEventListener(type, handler as EventListener, options);
  return () => target.removeEventListener(type, handler as EventListener, options);
}

/** Dispatches a cancelable event of our own on `target`, for `handler` alone, and says whether it was cancelled. */
export function askHandler<T>(target: EventTarget, name: string, detail: T, handler?: (event: CustomEvent<T>) => void): boolean {
  const event = new CustomEvent(name, { bubbles: false, cancelable: true, detail });
  const listener = handler as EventListener | undefined;
  if (listener) target.addEventListener(name, listener, { once: true });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

/** An id for elements that point at each other (`aria-labelledby`, `aria-controls`), with a word that says what it is of. */
export const uniqueId = (prefix: string): string => `${prefix}-${useId()}`;

export function runAll(steps: readonly (() => void)[]): void {
  for (const step of steps) step();
}
