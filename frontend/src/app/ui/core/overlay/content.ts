import type { RootAttrs } from '../attrs';
import type { FocusHandlers } from './focus-scope';
import type { LayerHandlers, OutsideEvent } from './layers';
import type { PopperPlacement } from './popper';

/** The `content` input of an overlay: handlers of what closes it and moves the focus, and any attribute of its element. */
export type OverlayContent = LayerHandlers & FocusHandlers & RootAttrs;
/** The same for an overlay that floats beside its trigger. */
export type FloatingContent = OverlayContent & PopperPlacement;

const HANDLERS: Record<keyof LayerHandlers | keyof FocusHandlers, true> = {
  onEscapeKeyDown: true, onPointerDownOutside: true, onFocusOutside: true, onInteractOutside: true, onOpenAutoFocus: true, onCloseAutoFocus: true,
};
const PLACEMENT: Record<keyof PopperPlacement, true> = {
  side: true, sideOffset: true, align: true, alignOffset: true, avoidCollisions: true, collisionPadding: true, sticky: true,
  hideWhenDetached: true, prioritizePosition: true, updatePositionStrategy: true,
};

const pick = (props: object, keys: object, taken: boolean) =>
  Object.fromEntries(Object.entries(props).filter(([key, value]) => (key in keys) === taken && value !== undefined));

/** What of a `content` input goes on the element as attributes. */
export function contentAttrs(content: FloatingContent | undefined): RootAttrs {
  return pick(content ?? {}, { ...HANDLERS, ...PLACEMENT }, false);
}

/** What of a `content` input says where the panel stands, laid over the component's own preferences. */
export function contentPlacement(content: FloatingContent | undefined, defaults: PopperPlacement): PopperPlacement {
  return { ...defaults, ...pick(content ?? {}, PLACEMENT, true) };
}

/** Keeps an overlay open when the press took its target out of the page (it was not outside a moment ago). */
export function ignoreRemovedTargets(event: OutsideEvent<PointerEvent>): void {
  if (!(event.detail.originalEvent.target as Element).isConnected) event.preventDefault();
}

/** Whether a press asks for a context menu, which leaves a dialog open. */
export function isRightClick({ button, ctrlKey }: PointerEvent): boolean {
  return button === 2 || (button === 0 && ctrlKey);
}
