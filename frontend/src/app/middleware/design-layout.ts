import { useApp } from '@core/app-context';
import { isServer } from '@core/platform';
import { defineGuard, setPageLayout } from '@core/routing/navigation';
import { useTenantStore } from '@app/stores/tenant';
import { isAuthPageRoute } from '@app/utils/route';
import { resolveLayout } from '@app/utils/variant-registry';

/**
 * The layout the tenant's design draws a KIND of page in.
 *
 * Page files fix their layout at build time, so a page cannot pick one
 * per store; this resolves it per request instead (`resolveLayout`). The
 * sign-in pages take the Volt `auth-split` layout; a store with its own
 * design keeps the layout its page file names.
 */
export default defineGuard((to) => {
  const name = useApp().$routeBaseName(to);
  if (typeof name !== 'string' || !isAuthPageRoute(name)) return;
  const layout = resolveLayout('auth', useTenantStore().schemaName());
  if (!layout) return;
  // In the browser `setPageLayout` gives it to the next navigation that ends,
  // whichever it is: one the shopper chose while this one waited for their
  // session (`useSignedInAt`) would be drawn as a sign-in page.
  if (isServer) setPageLayout(layout);
  else to.meta.layout = layout;
});
