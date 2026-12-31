import { injectContext, provideContext } from '@core/context';
import type { ContextKey } from '@core/context';
import { reactiveState } from '@core/reactivity';
import type { UiPart } from '@app/utils/ui-element';

const CLOSED: ContextKey<Set<string>> = Symbol('closed-elements');

/**
 * Keeps which elements of a section its visitor closed (an alert with a button
 * for it), by node id, for as long as the section is on the page
 * (`PageSection/Renderer`). Kept here and not in the element, so whatever holds
 * it knows it draws nothing any more (`useElementDraws`): a band of nothing
 * else goes with it.
 */
export function provideClosedElements() {
  const closed = reactiveState(new Set<string>());
  provideContext(CLOSED, closed);
  return closedElements(closed);
}

export function useClosedElements() {
  return closedElements(injectContext(CLOSED, undefined));
}

function closedElements(closed: Set<string> | undefined) {
  return {
    isClosed: ({ nodeId }: UiPart): boolean => nodeId !== undefined && !!closed?.has(nodeId),
    close({ nodeId }: UiPart): void {
      if (!closed || nodeId === undefined)
        throw new Error('An element was closed outside a section (`provideClosedElements`)');
      closed.add(nodeId);
    },
  };
}
