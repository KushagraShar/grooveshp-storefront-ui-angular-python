import { isExternalUrl } from '@core/routing/route-location';
import type { RouteLocationRaw } from '@core/routing/route-location';
import type { AppRouter } from '@core/routing/router';
import { SUPPORTED_LOCALES } from '@app/i18n/locales';

const WITH_LOCALE = new RegExp(`^/(${SUPPORTED_LOCALES.join('|')})($|[/?#])`);

/** Where a component's `to` leads: a bare path is that page in the language on screen, as `ui-link` has it. */
export function localizedTarget(router: AppRouter, to: RouteLocationRaw | null | undefined, external = false): RouteLocationRaw | null | undefined {
  if (typeof to !== 'string' || !to.startsWith('/') || external || isExternalUrl(to) || WITH_LOCALE.test(to)) return to;
  return router.localePath(to);
}
