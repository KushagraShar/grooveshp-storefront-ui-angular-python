import { parsePath } from 'ufo';
import { useApp } from '@core/app-context';
import { isServer } from '@core/platform';
import type { RouteLocation } from '@core/routing/route-location';
import { useRouter } from '@core/routing/router';
import { navigationTargetOf } from '@app/utils/client-errors';

/**
 * For what waits before it takes the shopper to another page (a page's guard, on
 * the way to `at`; a component of the page `at`): whether they are still going to
 * `at`, or on it, once the wait is over. The router follows a redirect of a
 * navigation that a later one has replaced, so a press the shopper gave up on
 * would pull them off the page they chose next. A guard answers that with
 * nothing, never `false`: the router then cancels it, and `false` would rewind a
 * step back.
 */
export function useStillHeadedTo(): (at: RouteLocation) => boolean {
  const navigation = navigationTargetOf(useApp());
  const { currentRoute } = useRouter();
  // One request is one navigation: the server has none to give up on.
  return (at) => isServer || navigation.leadsTo(at, currentRoute());
}

/**
 * The same for a component that may move the shopper at any time while its page
 * is open: whether they are on that page and not on their way to another. By the
 * path, since a page changes its own query and hash and stays the same page.
 */
export function useStillOnPage(): () => boolean {
  const navigation = navigationTargetOf(useApp());
  const { currentRoute } = useRouter();
  const { path } = currentRoute();
  return () => currentRoute().path === path && parsePath(navigation.fullPath() ?? path).pathname === path;
}
