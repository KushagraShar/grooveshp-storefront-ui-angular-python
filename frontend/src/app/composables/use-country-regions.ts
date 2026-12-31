import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import type { Region } from '@shared/openapi/types.gen';
import type { Pagination } from '@shared/types/pagination';
import { useApi } from './use-api';

/**
 * The regions of a form's chosen country, for its `RegionPicker`.
 *
 * The query is reactive, so a country change asks again by itself, and
 * nothing is asked while no country is chosen. A failed read leaves an
 * empty list and sets `retryRegions`, which the picker offers in place.
 *
 * `query` narrows the list. Await `regionsRequest` where the first render
 * needs it.
 */
export function useCountryRegions(country: () => string | undefined, query: { shippable?: true } = {}) {
  const { locale } = useApp().$i18n;

  const regionsRequest = useApi<Pagination<Region>>('/api/regions', {
    enabled: computed(() => !!country()),
    query: computed(() => ({
      country: country(),
      languageCode: locale(),
      ...query,
    })),
  });
  const { data: regions, error, refresh } = regionsRequest;

  return {
    regions,
    regionsRequest,
    /** Asks again; set only while the list could not be read. */
    retryRegions: computed(() => (error() ? () => refresh() : undefined)),
  };
}
