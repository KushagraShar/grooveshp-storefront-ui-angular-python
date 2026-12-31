import { computed } from '@angular/core';
import { useStoreSettings } from './use-store-settings';

/**
 * The store's own location: `STORE_GEO_LAT` / `STORE_GEO_LNG`, decimal
 * degrees, as Django serves them (`values.storeGeoLat` / `storeGeoLng`,
 * validated in range when written).
 *
 * One reading for both places that show it: the LocalBusiness
 * structured data (`app.ts`) and the location map band, so the map's pin and
 * the location given to search engines are one.
 *
 * `undefined` until both are set. `0` is a coordinate, not a missing one.
 */
export function useStoreLocation() {
  const { values } = useStoreSettings();
  return computed(() => {
    const lat = values()?.storeGeoLat;
    const lng = values()?.storeGeoLng;
    return typeof lat === 'number' && typeof lng === 'number' ? { lat, lng } : undefined;
  });
}
