import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { useRoute } from '@core/routing/router';
import { RedirectToURLs } from '@shared/constants/index';
import { returnPath, returnTarget } from '@app/utils/auth';
import { isAuthFlowRoute } from '@app/utils/route';
import type { AuthFlowRoute } from '@app/utils/route';

/**
 * Every link to a sign-in, sign-up or other auth page (the chrome's, the
 * links from one auth form to another, the start-over and back links, the
 * sign-up invitations on the store's pages, in every design), each
 * bringing the shopper back to the page they left: path and query, in the page's language, as the auth
 * middleware does. From a sign-in or sign-up page itself the page is no
 * destination: the link carries on the `next` that page came with, so
 * signing up from `/account/login?next=/cart` still ends on the cart
 * (the flow's completion reads `next` from its own route). Only a path
 * of this store travels on (`safeRelativePath`, the open-redirect guard
 * every reader of `next` uses).
 *
 * A link that invites from the page itself (to write a review, to join the
 * points programme), where the header's only leads to the account, names the
 * place it stands at (`hash`, `PAGE_CONTENT` for the page as a whole). It brings
 * back there a shopper who was signed in all along too, and pressed before the
 * page knew them (`middleware/guest.ts`).
 *
 * Locations, not paths: a `uiLink` adds the language prefix itself, everything
 * else passes them through `localePath`.
 */
export function useAuthLinks() {
  const route = useRoute();
  const { $routeBaseName } = useApp();

  // Without the page's hash: the server never receives one, so a `next`
  // carrying it would differ between the SSR HTML and hydration. On an auth
  // page, the destination it came with (`returnPath`, the guard every
  // reader uses); elsewhere the page (`returnTarget`: its path, and its
  // query only where the page marks it view state).
  const next = computed(() =>
    isAuthFlowRoute(String($routeBaseName(route) ?? '')) ? returnPath(route.query.next) : returnTarget(route),
  );

  /**
   * The auth page `name` with the shopper's destination, and `hash` (a
   * place on the page, `#reviews`) after it. Always a location object,
   * never a bare route name: callers read its `query` (`next`) without
   * narrowing. Read it where it is rendered (a template, a click), so it
   * follows the route.
   */
  const authLink = (name: AuthFlowRoute, { hash }: { hash?: string } = {}): Exclude<RouteLocationRaw, string> => ({
    name,
    query: next() ? { next: hash ? `${next()!}${hash}` : next()! } : undefined,
  });

  return {
    authLink,
    signIn: computed(() => authLink(RedirectToURLs.LOGIN_URL)),
    signUp: computed(() => authLink('account-signup')),
  };
}
