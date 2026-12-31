import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { blockedFeaturePaths, isFeaturePathBlocked } from '@shared/utils/gated-routes';
import { standardHeaderLinks } from '@shared/utils/standard-header';
import type { StandardHeaderLink } from '@shared/utils/standard-header';
import { useTenantStore } from '@app/stores/tenant';

/**
 * The links of a header nobody set (`standardHeaderLinks`), less every one
 * whose page the store's features switch off. Each design words them itself:
 * a word may be its header's own text (`label` is the key).
 */
export function useStandardHeader(design?: string): Signal<StandardHeaderLink[]> {
  const tenantStore = useTenantStore();
  return computed(() => {
    const blocked = blockedFeaturePaths(tenantStore.config());
    return standardHeaderLinks(design).filter(({ route }) => !isFeaturePathBlocked(route, blocked));
  });
}
