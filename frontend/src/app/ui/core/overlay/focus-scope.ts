import { askHandler, listen, runAll } from './dom';

/** What a caller can do as focus moves into an overlay and back. `preventDefault()` leaves the focus to the caller. */
export interface FocusHandlers {
  onOpenAutoFocus?: (event: Event) => void;
  onCloseAutoFocus?: (event: Event) => void;
}

export interface FocusScopeOptions {
  /** Read as something happens, so the handlers may change while the scope is open. */
  handlers: () => FocusHandlers;
  /** Whether focus is brought back when it leaves. */
  trapped?: () => boolean;
  /** Tab goes on from the last element to the first. */
  loop?: boolean;
}

interface FocusScope { paused: boolean }

/** The scopes that are open, the one on top first. Only that one holds the focus. */
let scopes: FocusScope[] = [];

/**
 * Moves the focus into `container`, holds it there, and gives it back when the scope is closed by the function this
 * returns.
 */
export function openFocusScope(container: HTMLElement, options: FocusScopeOptions): () => void {
  const scope: FocusScope = { paused: false };
  if (scopes[0]) scopes[0].paused = true;
  scopes = [scope, ...scopes];

  const active = () => !scope.paused && (options.trapped?.() ?? false);
  let lastFocused: HTMLElement | undefined;
  const bringBack = () => focusElement(lastFocused, { select: true });
  const observer = new MutationObserver((mutations) => {
    // What had the focus was taken out of the page: keep the focus inside.
    if (!active() || !lastFocused || !mutations.some(({ removedNodes }) => removedNodes.length)) return;
    if (!container.contains(document.activeElement) && !container.contains(lastFocused)) focusElement(container);
  });
  observer.observe(container, { childList: true, subtree: true });
  const listeners = [
    listen(document, 'focusin', (event) => {
      if (!active()) return;
      if (container.contains(event.target as Node)) lastFocused = event.target as HTMLElement;
      else bringBack();
    }),
    listen(document, 'focusout', (event) => {
      // Without a related target the window lost the focus, or the element went away: both are none of our business.
      if (active() && event.relatedTarget && !container.contains(event.relatedTarget as Node)) bringBack();
    }),
    listen(container, 'keydown', event => (options.loop && !scope.paused ? keepTabInside(event, container) : undefined)),
  ];

  const focusedBefore = document.activeElement as HTMLElement | null;
  if (!container.contains(focusedBefore)) {
    const kept = askHandler(container, 'focusScope.open', undefined, event => options.handlers().onOpenAutoFocus?.(event));
    if (!kept) {
      focusFirst(tabbableCandidates(container), { select: true });
      if (document.activeElement === focusedBefore) focusElement(container);
    }
  }

  return () => {
    observer.disconnect();
    runAll(listeners);
    const kept = askHandler(container, 'focusScope.close', undefined, event => options.handlers().onCloseAutoFocus?.(event));
    // Later, so that whatever is handling the event that closed it has done its own focusing.
    setTimeout(() => {
      if (!kept) focusElement(focusedBefore ?? document.body, { select: true });
      const wasOnTop = scopes[0] === scope;
      scopes = scopes.filter(other => other !== scope);
      if (wasOnTop && scopes[0]) scopes[0].paused = false;
    });
  };
}

function keepTabInside(event: KeyboardEvent, container: HTMLElement): void {
  if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
  const candidates = tabbableCandidates(container);
  const first = candidates.find(element => !isHidden(element, container));
  const last = candidates.findLast(element => !isHidden(element, container));
  const focused = document.activeElement;
  if (!first || !last) {
    if (focused === container) event.preventDefault();
    return;
  }
  const edge = event.shiftKey ? first : last;
  if (focused !== edge) return;
  event.preventDefault();
  focusElement(event.shiftKey ? last : first, { select: true });
}

/** The elements Tab stops at, in its order. Hidden ones are among them. */
export function tabbableCandidates(container: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_ELEMENT, (node) => {
    const element = node as HTMLInputElement;
    if (element.disabled || element.hidden || (element.tagName === 'INPUT' && element.type === 'hidden')) return NodeFilter.FILTER_SKIP;
    return element.tabIndex >= 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
  });
  while (walker.nextNode()) found.push(walker.currentNode as HTMLElement);
  const order = (element: HTMLElement) => element.tabIndex || Infinity;
  return found.sort((a, b) => (order(a) === order(b) ? 0 : order(a) - order(b)));
}

function isHidden(element: HTMLElement, upTo: HTMLElement): boolean {
  if (getComputedStyle(element).visibility === 'hidden') return true;
  for (let node: HTMLElement | null = element; node && node !== upTo; node = node.parentElement) {
    if (getComputedStyle(node).display === 'none') return true;
  }
  return false;
}

/** Focuses the first of `candidates` that takes the focus, and says whether one did. */
export function focusFirst(candidates: readonly (HTMLElement | null | undefined)[], options?: { select?: boolean }): boolean {
  const before = document.activeElement;
  for (const candidate of candidates) {
    if (candidate === before) return true;
    focusElement(candidate, options);
    if (document.activeElement !== before) return true;
  }
  return false;
}

export function focusElement(element: HTMLElement | null | undefined, { select = false } = {}): void {
  if (!element) return;
  const before = document.activeElement;
  element.focus({ preventScroll: true });
  if (select && element !== before && element instanceof HTMLInputElement) element.select();
}

/** How many open overlays want the guards. */
let guarded = 0;

/**
 * Puts a focusable element at each end of `<body>`, so that focus leaving the last overlay of the page is still seen as
 * an event and does not go to the browser's own controls. Returns what takes them out.
 */
export function addFocusGuards(): () => void {
  const guards = document.querySelectorAll('[data-reka-focus-guard]');
  document.body.prepend(guards[0] ?? createGuard());
  document.body.append(guards[1] ?? createGuard());
  guarded++;
  return () => {
    if (--guarded === 0) document.querySelectorAll('[data-reka-focus-guard]').forEach(guard => guard.remove());
  };
}

function createGuard(): HTMLElement {
  const guard = document.createElement('span');
  guard.setAttribute('data-reka-focus-guard', '');
  guard.tabIndex = 0;
  guard.style.cssText = 'outline: none; opacity: 0; position: fixed; pointer-events: none';
  return guard;
}
