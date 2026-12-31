import { computed } from '@angular/core';
import { useMounted } from '@core/browser';
import { useUserSession } from '@core/session';

/**
 * The session, as a component on a page served from the page cache may draw it.
 *
 * Those pages are rendered and replayed anonymously (`backend/app/shared/constants/prerender.py`), and the visitor's session
 * arrives once the app has resolved (`app/plugins/setup.ts`). A component
 * hydrated lazily (`hydrate on viewport`, `lazySection`) hydrates
 * AFTER that, so reading the raw `loggedIn` in its first render draws the
 * signed-in markup over the anonymous HTML it was sent: a hydration mismatch
 * on every signed-in visit.
 *
 * `loggedIn` and `user` here stay the guest's until the component has
 * mounted, so the first render equals the server's and the signed-in parts
 * appear right after. Use it, not `useUserSession()`, for anything that
 * changes what such a component draws. A handler that runs on a click may
 * read either.
 *
 * It holds for what the component renders itself, not for a deferred or lazy
 * child, which hydrates after this one has mounted, when the session is already
 * the reader's. So such a child is shown only inside an `@if` on the session
 * (false on the first render, hence created after mount and never hydrated),
 * and a state that follows the session is two such children, not one whose
 * inputs follow it.
 */
export function useSessionAfterHydration() {
  const { loggedIn, user } = useUserSession();
  const mounted = useMounted();

  return {
    loggedIn: computed(() => mounted() && loggedIn()),
    user: computed(() => (mounted() ? user() : null)),
  };
}
