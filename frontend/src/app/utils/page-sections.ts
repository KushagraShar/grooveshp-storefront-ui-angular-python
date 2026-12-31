import { inject } from '@angular/core';
import { ContextNode, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';
import type { BuilderSection } from '@shared/types/builder';

export type PageSections = (() => readonly BuilderSection[])[];
export const PAGE_SECTIONS: ContextKey<PageSections> = Symbol('page-sections');
/** A page may be made of two documents (an article's, and the one inside its text): one list for each component that draws them. */
const pages = new WeakMap<ContextNode, PageSections>();

/** Lets what a page draws find a window that stands anywhere on it (`usePageWindows`). Apart from the finding, which only a page with such a button loads. */
export function providePageSections(sections: () => readonly BuilderSection[]): void {
  const page = inject(ContextNode, { self: true });
  const lists = pages.get(page) ?? [];
  lists.push(sections);
  pages.set(page, lists);
  provideContext(PAGE_SECTIONS, lists);
}
