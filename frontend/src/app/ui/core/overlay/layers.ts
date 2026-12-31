import { askHandler, listen, runAll } from './dom';

/** Dispatched on what was pressed or focused outside a layer. `preventDefault()` keeps the layer open. */
export type OutsideEvent<E extends Event = PointerEvent | FocusEvent> = CustomEvent<{ originalEvent: E }>;

/** What a caller can listen to, through the `content` input of an overlay. `preventDefault()` keeps it open. */
export interface LayerHandlers {
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  onPointerDownOutside?: (event: OutsideEvent<PointerEvent>) => void;
  onFocusOutside?: (event: OutsideEvent<FocusEvent>) => void;
  /** Either of the two above. */
  onInteractOutside?: (event: OutsideEvent) => void;
}

export interface LayerOptions {
  /** Read as something happens, so the handlers may change while the layer is open. */
  handlers: () => LayerHandlers;
  dismiss: () => void;
  /** Makes the page behind the layer deaf to the pointer (`pointer-events: none` on `<body>`), as menus and selects do. */
  blocksPage?: boolean;
  /**
   * Keeps a press outside from reaching the layers below. A dialog does so without {@link blocksPage}: its overlay takes
   * the presses, and changing `pointer-events` on `<body>` restyles the whole page.
   */
  modal?: boolean;
}

interface Layer extends LayerOptions {
  element: HTMLElement;
  /** Not while the press that opened it is still being dispatched. */
  listening: boolean;
  pressedInside: boolean;
  focusedInside: boolean;
  /** Stops waiting for the click that follows a touch. */
  forgetTouch?: () => void;
}

/** The open layers, the one on top last. Escape is answered by that one alone. */
let layers: Layer[] = [];
/** Elements outside every layer whose use counts as inside: the toasts. */
const branches = new Set<Element>();
let stopListening: (() => void) | undefined;

/** Registers an open overlay: Escape, a press outside it and focus outside it dismiss it. Returns what takes it off. */
export function openLayer(element: HTMLElement, options: LayerOptions): () => void {
  const layer: Layer = { ...options, element, listening: false, pressedInside: false, focusedInside: false };
  element.setAttribute('data-dismissable-layer', '');
  layers = [...layers, layer];
  stopListening ??= listenToPage();
  syncPointerEvents();

  const timer = setTimeout(() => { layer.listening = true; });
  const listeners = [
    listen(element, 'pointerdown', () => { layer.pressedInside = true; }, { capture: true }),
    listen(element, 'focus', () => { layer.focusedInside = true; }, { capture: true }),
    listen(element, 'blur', () => { layer.focusedInside = false; }, { capture: true }),
  ];
  return () => {
    clearTimeout(timer);
    runAll(listeners);
    layer.forgetTouch?.();
    layers = layers.filter(other => other !== layer);
    element.style.pointerEvents = '';
    syncPointerEvents();
    if (layers.length) return;
    stopListening?.();
    stopListening = undefined;
  };
}

/** Makes `element` count as inside every layer. Returns what undoes it. */
export function addLayerBranch(element: Element): () => void {
  branches.add(element);
  return () => branches.delete(element);
}

function listenToPage(): () => void {
  const listeners = [
    listen(window, 'keydown', onKeyDown),
    listen(document, 'pointerdown', onPointerDown),
    listen(document, 'focusin', event => queueMicrotask(() => onFocusIn(event))),
  ];
  return () => runAll(listeners);
}

function onKeyDown(event: KeyboardEvent): void {
  const top = layers.at(-1);
  if (event.key !== 'Escape' || !top) return;
  top.handlers().onEscapeKeyDown?.(event);
  if (!event.defaultPrevented) top.dismiss();
}

function onPointerDown(event: PointerEvent): void {
  if (!(event.target instanceof Element)) return;
  for (const layer of layers) {
    if (!layer.listening) continue;
    layer.forgetTouch?.();
    layer.forgetTouch = undefined;
    const inside = layer.pressedInside || isInside(layer, event.target);
    layer.pressedInside = false;
    if (inside) continue;
    const report = () => {
      if (hearsPresses(layer)) reportOutside(layer, 'onPointerDownOutside', event);
    };
    // A touch may turn out to be a scroll, and what it presses gets its click later: wait for that click.
    if (event.pointerType === 'touch') layer.forgetTouch = listen(document, 'click', report, { once: true });
    else report();
  }
}

function onFocusIn(event: FocusEvent): void {
  if (!(event.target instanceof Element)) return;
  for (const layer of layers) {
    if (!layer.focusedInside && !isInside(layer, event.target)) reportOutside(layer, 'onFocusOutside', event);
  }
}

function reportOutside(layer: Layer, kind: 'onPointerDownOutside' | 'onFocusOutside', originalEvent: PointerEvent | FocusEvent): void {
  const target = originalEvent.target as Element;
  if ([...branches].some(branch => branch.contains(target))) return;
  const handlers = layer.handlers();
  const kept = askHandler(target, `layer.${kind}`, { originalEvent }, (event) => {
    (handlers[kind] as ((event: OutsideEvent) => void) | undefined)?.(event);
    handlers.onInteractOutside?.(event);
  });
  if (!kept) layer.dismiss();
}

/** Whether `target` is in the layer or in one drawn after it, such as a menu opened from inside a dialog. */
function isInside(layer: Layer, target: Element): boolean {
  if (layer.element.contains(target)) return true;
  const other = target.closest('[data-dismissable-layer]');
  return other !== null && (layer.element.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

function hearsPresses(layer: Layer): boolean {
  const index = layers.indexOf(layer);
  return index !== -1 && index >= layers.findLastIndex(({ blocksPage, modal }) => blocksPage || modal);
}

let bodyPointerEvents: string | undefined;

/** `pointer-events` of the page and of each layer: only what is above the last layer that blocks the page is live. */
function syncPointerEvents(): void {
  const { style } = document.body;
  const blocking = layers.findLastIndex(({ blocksPage }) => blocksPage);
  if (blocking === -1) {
    if (bodyPointerEvents === undefined) return;
    style.pointerEvents = bodyPointerEvents;
    bodyPointerEvents = undefined;
    for (const { element } of layers) element.style.pointerEvents = '';
    return;
  }
  if (bodyPointerEvents === undefined) {
    bodyPointerEvents = style.pointerEvents;
    style.pointerEvents = 'none';
  }
  layers.forEach(({ element }, index) => { element.style.pointerEvents = index >= blocking ? 'auto' : 'none'; });
}
