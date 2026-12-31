import {
  BUILDER_CANVAS_ITEMS_ATTRIBUTE,
  BUILDER_CANVAS_NODE_ATTRIBUTE,
  BUILDER_CANVAS_TEXT_ATTRIBUTE,
  BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE,
} from '@shared/constants/builder-editor';
import type { SettingsPointer } from '@shared/types/builder';

/** What the marks of the canvas say of a place on the page (`useBuilderMark` puts them there, `bridge.ts` acts on them). */

/** A text of the page that may be typed over: the element that draws it, and the setting of a node it is. */
export interface CanvasText {
  mark: HTMLElement;
  node: string;
  pointer: SettingsPointer;
}

/** The elements that stand in one, seen through the hosts of components (`data-host`), which are in the page's tree and have no box. */
export const childrenOf = (element: Element): Element[] =>
  [...element.children].flatMap((child) => (child.hasAttribute('data-host') ? childrenOf(child) : [child]));

/** The element that one stands in, by the same measure. */
export function parentOf(element: Element): Element | null {
  const { parentElement } = element;
  return parentElement?.hasAttribute('data-host') ? parentOf(parentElement) : parentElement;
}

/** The elements that take no words in them, whatever is marked. */
const HOLDS_NO_TEXT = 'img, input, textarea, select, svg, picture, video, audio, iframe, canvas, object, embed, hr, br';

/**
 * The node a target is on: the innermost node mark around it, the node that a
 * text drawn outside its node's mark names, or the item of a UI component's list the
 * target is in (`BUILDER_CANVAS_ITEMS_ATTRIBUTE`).
 */
export function nodeAt(target: EventTarget | null): string | null {
  for (let element = target instanceof Element ? target : null; element; element = element.parentElement) {
    const own =
      element.getAttribute(BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE) ?? element.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE);
    if (own) return own;
    const list = parentOf(element);
    const ids = list?.getAttribute(BUILDER_CANVAS_ITEMS_ATTRIBUTE)?.split(' ');
    const item = list && ids?.[childrenOf(list).indexOf(element)];
    if (item) return item;
  }
  return null;
}

/** The text a target is part of, and the node it is a setting of. */
export function textAt(target: EventTarget | null): CanvasText | null {
  const mark = target instanceof Element ? target.closest<HTMLElement>(`[${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`) : null;
  const node = nodeAt(mark);
  return mark && node && !mark.matches(HOLDS_NO_TEXT)
    ? { mark, node, pointer: mark.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) as SettingsPointer }
    : null;
}
