import { defineGuard } from '@core/routing/navigation';
import type { StoreFeatureName } from '@shared/utils/store-feature';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { pageError } from './page-error';

/**
 * Factories for the route middlewares that gate a page, and the ONE
 * way a page answers "this store does not have that": a hard 404, so
 * the page is indistinguishable from a route that never existed.
 */

/**
 * Gate a page behind a store feature. Synchronous — the decision is
 * `TenantConfig.features`, already on the render — and the same one
 * the API, the menus and the sitemap apply (`useStoreFeature`).
 */
export function createFeatureGate(name: StoreFeatureName) {
  return defineGuard(() => {
    if (useStoreFeature(name)()) return;

    throw pageError({ status: 404, statusText: 'Not Found' });
  });
}
