import { computed } from '@angular/core';
import { storeFeatureOn } from '@shared/utils/store-feature';
import type { StoreFeatureName } from '@shared/utils/store-feature';
import { useTenantStore } from '@app/stores/tenant';

/**
 * Whether a store feature is on — the ONE reader of
 * `TenantConfig.features`, for components, composables and route
 * middleware alike (the tenant is resolved before any of them runs).
 *
 * Synchronous and never fetched: the answer is in the tenant payload
 * every render already has, so there is no loading state and no
 * fallback to choose. See `shared/utils/store-feature.ts`.
 */
export function useStoreFeature(name: StoreFeatureName) {
  const tenantStore = useTenantStore();
  return computed(() => storeFeatureOn(tenantStore.config(), name));
}
