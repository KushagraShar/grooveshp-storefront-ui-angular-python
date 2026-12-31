import { useLocalePath } from '@core/i18n';
import { defineGuard, navigateTo } from '@core/routing/navigation';
import { legalRouteNameOf } from '@shared/utils/legal-pages';

/** A legal text has an address of its own: `/info/terms` leads to `/terms-of-use`. */
export default defineGuard((to) => {
  const legalRoute = to.params['slug'] && legalRouteNameOf(to.params['slug']);
  if (legalRoute) return navigateTo(useLocalePath()(legalRoute), { redirectCode: 301, replace: true });
});
