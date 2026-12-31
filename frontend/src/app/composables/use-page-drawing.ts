// A file of its own: every page with an anchor hands its drawing over, and only
// a page a store saved needs the anchor's rules (`usePageAnchor`).
import type { Signal, TemplateRef } from '@angular/core';
import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';

/** What a page tells its own drawing of its anchor: the heading it draws, and whether a section of the store is right above or below it. */
export interface PageDrawingProps {
  heading: 'h1' | 'h2' | undefined;
  above: boolean;
  below: boolean;
}
/** The template a page draws its anchor with, given {@link PageDrawingProps} as its context. */
type PageDrawing = Signal<TemplateRef<PageDrawingProps> | undefined>;

const PAGE_DRAWING: ContextKey<PageDrawing> = Symbol('page-drawing');

/**
 * Hands the page's own drawing of its anchor, a slot of the page's file, to the
 * section that stands for it (`Storefront/SavedPage`'s `PageDrawing`). The page
 * keeps its data, its texts and its markup in one file, and a store can still
 * put sections around it.
 */
export function providePageDrawing(drawing: PageDrawing): void {
  provideContext(PAGE_DRAWING, drawing);
}

/** The drawing of the page around. An anchor drawn where no page draws it has nothing to show and fails. */
export function usePageDrawing(): PageDrawing {
  const drawing = injectContext(PAGE_DRAWING, undefined);
  if (!drawing) throw new Error('The working part of a page was drawn on a page that does not draw it');
  return drawing;
}
