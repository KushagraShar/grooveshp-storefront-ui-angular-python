import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';
import type { ElementTag } from '@ui/core/primitive';
import {
  BUILDER_CANVAS_ITEMS_ATTRIBUTE,
  BUILDER_CANVAS_NODE_ATTRIBUTE,
  BUILDER_CANVAS_TEXT_ATTRIBUTE,
  BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE,
} from '@shared/constants/builder-editor';
import type { SettingsPointer } from '@shared/types/builder';

const ON_CANVAS: ContextKey<boolean> = Symbol('builder-canvas-mark');
const IN_COPY: ContextKey<boolean> = Symbol('builder-canvas-copy');

/**
 * Enables node marks inside a section or a chrome document on the editor's
 * preview (`PageSection/Renderer`, the chrome renderers).
 */
export function provideBuilderMark(): void {
  provideContext(ON_CANVAS, true);
}

/** Says that what stands in here is a copy for the eye alone (`Element/Copy`): a press on it picks its node, and its texts are typed over in the first. */
export function provideBuilderCopy(): void {
  provideContext(IN_COPY, true);
}

interface BuilderMarked {
  nodeId?: string;
}

/**
 * The attributes that mark a node on the editor's preview from the `nodeId`
 * `sectionProps` gave it (every list child and every static part, at any
 * depth), which a click picks and the editor outlines
 * (`app/builder/canvas/bridge.ts` picks the innermost mark, so a part before
 * its section).
 *
 * `mark(node)` goes on the element that draws the node. A UI library component
 * that draws its items itself and takes no attribute for one (`ui-accordion`,
 * `ui-timeline`) gets `mark.items(nodes)` on the component instead: the canvas
 * reads the item drawn at each position as the node at that position, so the
 * list given has to be the one drawn, item for item. An item with no `nodeId`
 * (a generated one) keeps its place, unmarked.
 *
 * `:data-builder-text="mark.text(pointer)"` (`BUILDER_CANVAS_TEXT_ATTRIBUTE`)
 * goes on the element that draws a text setting of the node, for it to be
 * typed over there (`app/builder/canvas/text-edit.ts`): on the element whose
 * own
 * words it is, whatever else stands in it (an icon, a part of the heading
 * marked by itself), and on each element of a text drawn as several
 * (paragraphs). A text a UI library component draws itself is marked through
 * its slot, given on the canvas alone (`mark.onCanvas`). It is one attribute
 * and no spread of them, which would put the element's classes in another order
 * for shoppers too.
 *
 * `mark.textOf(node, pointer)` is for a text drawn outside what marks its node
 * (the name over a progress bar, an avatar's letters beside a tab's name): it
 * names the node too, which stays outlined where `mark(node)` is.
 * `mark.tag(tag, pointer)` is the tag of a heading a component draws itself and
 * lets be chosen (`as.title`): the same element, with the mark on it.
 *
 * Nothing off the canvas or without a `nodeId`, so a shopper's markup and the
 * design-render snapshots stay as they are.
 */
export function useBuilderMark() {
  const onCanvas = injectContext(ON_CANVAS, false);
  const mark = (node: BuilderMarked | undefined): Record<string, string> =>
    onCanvas && node?.nodeId ? { [BUILDER_CANVAS_NODE_ATTRIBUTE]: node.nodeId } : {};
  const items = (nodes: readonly BuilderMarked[]): Record<string, string> => {
    const ids = nodes.map(({ nodeId }) => nodeId ?? '');
    return onCanvas && ids.some(Boolean) ? { [BUILDER_CANVAS_ITEMS_ATTRIBUTE]: ids.join(' ') } : {};
  };
  const inCopy = injectContext(IN_COPY, false);
  const text = (pointer: SettingsPointer | undefined): SettingsPointer | undefined =>
    onCanvas && !inCopy ? pointer : undefined;
  const textOf = (node: BuilderMarked | undefined, pointer: SettingsPointer): Record<string, string> =>
    node?.nodeId && text(pointer)
      ? { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: pointer, [BUILDER_CANVAS_TEXT_NODE_ATTRIBUTE]: node.nodeId }
      : {};
  const tag = (name: string, pointer: SettingsPointer): ElementTag =>
    text(pointer) ? { tag: name, attrs: { [BUILDER_CANVAS_TEXT_ATTRIBUTE]: pointer } } : name;
  return Object.assign(mark, { items, text, textOf, tag, onCanvas });
}
