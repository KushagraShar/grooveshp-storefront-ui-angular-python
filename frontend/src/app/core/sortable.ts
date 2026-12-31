import Sortable from 'sortablejs';
import { whileThere } from './browser';
import type { ElementTarget, Stop } from './browser';

export interface Sorting {
  stop: Stop;
  option: Sortable['option'];
}

/** Lets the visitor drag the children of an element into another order. A module of its own: only the page editor needs the library. */
export function useSortable(target: ElementTarget<HTMLElement>, options: Sortable.Options = {}): Sorting {
  let made: Sortable | undefined;
  const stop = whileThere(target, ([element]) => {
    made = Sortable.create(element!, options);
    return () => {
      made?.destroy();
      made = undefined;
    };
  });
  return { stop, option: ((name: never, value: never) => made?.option(name, value)) as unknown as Sortable['option'] };
}

/** Puts an element back among its siblings, after a drag moved it before the application did. */
export function insertNodeAt(parent: Element, element: Element, index: number): void {
  parent.insertBefore(element, parent.children[index] ?? null);
}
