import { useApp } from '@core/app-context';
import { useLocalePath } from '@core/i18n';
import { defineGuard, navigateTo } from '@core/routing/navigation';
import type { RouteLocation } from '@core/routing/route-location';
import { RedirectToURLs } from '@shared/constants/index';
import { useSignedInAt } from '@app/composables/use-signed-in';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { returnTarget } from '@app/utils/auth';
import { isRouteProtected } from '@app/utils/route';

export default defineGuard(async (to, _from) => {
  const nuxtApp = useApp();
  const signedIn = useSignedInAt(to);
  const localePath = useLocalePath();
  // A store without customer accounts has no sign-in page to send a guest
  // to: an account page answers 404 itself (`customer-accounts-enabled`).
  const customerAccounts = useStoreFeature('customerAccounts');

  // The session is asked for by a protected page alone: any other opens without waiting for it.
  const verifyAuthenticatedRoutes = async (to: RouteLocation) => {
    const routeName = nuxtApp.$routeBaseName(to);
    if (!routeName) return;
    if (!customerAccounts() || !isRouteProtected(String(routeName)) || (await signedIn()) !== false) return;
    return nuxtApp.runWithContext(() =>
      // The page's path, its query only where the page marks it view
      // state (`returnTarget`): a query can hold a token.
      navigateTo(localePath({ name: RedirectToURLs.LOGIN_URL, query: { next: returnTarget(to) } })),
    );
  };

  return await verifyAuthenticatedRoutes(to);
});
