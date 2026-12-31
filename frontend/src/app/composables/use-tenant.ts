import { useState } from '@core/app-context';
import type { TenantConfig } from '@shared/openapi/types.gen';

export function useTenant() {
  return useState<TenantConfig | null>('tenant');
}
