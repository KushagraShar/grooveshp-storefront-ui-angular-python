import { effectScope, getCurrentScope } from '@core/reactivity';

/**
 * For what an async composable registers after an `await`: a head entry, a
 * request or a watcher. Runs it in the calling component's effect scope, so it
 * ends when the component does.
 *
 * An `await` leaves the component's injection context. After one, `useHead`,
 * `useApi` and `watch` find no component, so nothing disposes of them: after a
 * client navigation the next page would keep the article's `og:url`, and a
 * change of language would still request the left article's category. With a
 * scope, each of them ends with the component. Not for lifecycle hooks, which
 * need the component itself.
 *
 * Call it before the first `await`, and what it returns after. For a page left
 * while it was loading, what runs is ended at once, as leaving the page would
 * have ended it: no head entry stays and a request is cancelled.
 */
export function useSetupScope() {
  const scope = getCurrentScope()!;
  return <T,>(register: () => T): T => {
    if (scope.active) return scope.run(register)!;
    const left = effectScope(true);
    try {
      return left.run(register)!;
    } finally {
      left.stop();
    }
  };
}
