import { computed } from '@angular/core';
import type { PublicSettings } from '@shared/openapi/types.gen';
import { useApi } from './use-api';

/**
 * The store's public ``extra_settings`` — ONE fetch per render.
 *
 * Every reader, the composables built on it too, shares this single `useFetch`
 * under the `store-settings` key: one request per render and one payload entry
 * per page, instead of a request per key, and the route behind it
 * (`backend/app/api/settings/public.py`) caches per tenant so Django answers
 * once a minute per store. Options are fixed here so every caller registers the
 * same entry (`data` is shared across same-key calls only when the
 * options agree).
 *
 * Every public setting arrives typed, with the store's value or the one
 * Django declares, so no reader keeps a default of its own or parses a
 * string: the structured ones (announcement bar, auth panel, funding
 * banner, offices, opening hours, contact attachment types) and `values`,
 * every scalar in its own type (numbers, flags, coordinates). Fail-soft:
 * a fetch problem yields none of them (`values` is `null`). They are read on
 * the server too: with one shared request there is no per-flag cost, and the
 * real value in the server's HTML beats a client-side pop-in.
 */
export const STORE_SETTINGS_KEY = 'store-settings';

// The fail-soft payload: nothing configured. A disabled funding banner is
// how Django itself spells "none".
const EMPTY: Omit<PublicSettings, 'settings' | 'values' | 'withdrawalPeriodDays' | 'withdrawalTakesGiftCards'> = {
  announcementBar: null,
  authPanel: null,
  fundingBanner: { enabled: false },
  storeOffices: [],
  businessHours: null,
  contactAttachmentsTypes: [],
};

/** Every reader, component or middleware, registers the SAME entry. */
function useStoreSettingsFetch() {
  return useApi<PublicSettings | null>('/api/settings/public', {
    key: STORE_SETTINGS_KEY,
    default: () => null,
    // `dedupe` defaults to 'cancel': every further reader of the SAME key in
    // one render would abort the request in flight and issue a new one, so N
    // readers would cost N requests. 'defer' makes them wait on the pending
    // request instead.
    dedupe: 'defer',
  });
}

export function useStoreSettings() {
  const { data, error } = useStoreSettingsFetch();

  // `null` when the lookup failed: no scalar is guessed in its place, and
  // each reader renders nothing for the figure it needs.
  const values = computed(() => data()?.values ?? null);
  // The withdrawal period an order placed now gets, which Django computes
  // (the legal minimum, lengthened by the store's return window); `null`
  // when the lookup failed, like `values`.
  const withdrawalPeriodDays = computed(() => data()?.withdrawalPeriodDays ?? null);
  // Whether anyone may have a gift card purchase to withdraw from: Django
  // says `false` only for a store that sells none and never sold one; `null`
  // when the lookup failed, like `values`.
  const withdrawalTakesGiftCards = computed(() => data()?.withdrawalTakesGiftCards ?? null);
  const announcementBar = computed(() => data()?.announcementBar ?? EMPTY.announcementBar);
  const authPanel = computed(() => data()?.authPanel ?? EMPTY.authPanel);
  const fundingBanner = computed(() => data()?.fundingBanner ?? EMPTY.fundingBanner);
  const storeOffices = computed(() => data()?.storeOffices ?? EMPTY.storeOffices);
  const businessHours = computed(() => data()?.businessHours ?? EMPTY.businessHours);
  const contactAttachmentsTypes = computed(() => data()?.contactAttachmentsTypes ?? EMPTY.contactAttachmentsTypes);

  // Django sends every public setting, so no `values` means the lookup
  // failed. Callers that must tell that apart (a route gate renders on
  // it; a menu that hid links would disagree with the pages it links)
  // read `unavailable`.
  const unavailable = computed(() => !!error());
  return {
    values,
    withdrawalPeriodDays,
    withdrawalTakesGiftCards,
    announcementBar,
    authPanel,
    fundingBanner,
    storeOffices,
    businessHours,
    contactAttachmentsTypes,
    unavailable,
  };
}
