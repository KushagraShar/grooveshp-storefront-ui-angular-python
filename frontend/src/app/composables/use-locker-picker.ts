import { computed, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { onDestroy } from '@core/lifecycle';
import { log } from '@core/log';
import { debouncedSignal, reactiveState, watch, watchDebounced } from '@core/reactivity';
import type { GeocodedPlace, Locker, ShippingCarrier } from '@shared/shipping/interfaces';
import { describeApiErrorWith } from '@app/utils/api-error';
import { boundsOf } from '@app/utils/basemap';
import type { LngLatBox } from '@app/utils/basemap';
import {
  distanceKm,
  foldSearchText,
  lockerSearchWords,
  matchesQuery,
  postcodeCentre,
  searchQueryWords,
} from '@app/utils/locker-search';
import type { GeoPoint } from '@app/utils/locker-search';
import { useShopperLocation } from './use-shopper-location';

/**
 * The carrier-agnostic locker picker, apart from its drawing
 * (`Checkout/GenericLockerPicker` and the tenants' own), for any
 * {@link ShippingCarrier} (every carrier with lockers).
 *
 * Everything reads the carrier's whole catalogue (`fetchAll`), loaded
 * once per country (and cart size, for a carrier that sizes its lockers)
 * while the picker is open: the one search box above
 * the map and the list, the map, and the distances. Closing aborts a
 * load in flight; a failed load is one line with a retry, never a toast.
 *
 * - **Search** (`query`) matches name, address, city and postcode,
 *   ignoring case, Greek accents and the common Greeklish spellings
 * (`app/utils/locker-search.ts`). The list shows the matches and the
 *   map moves to them (`focus`).
 * - **Origin**: the shopper's position once they ask for it (`locate`),
 *   else the checkout's postcode (`postcodeCentre`). Results are sorted
 *   by distance from it, and with no query the list shows the nearest
 *   and the map frames them around it. The browser is asked for the
 *   position only on the shopper's click, or at opening when the
 *   permission is already granted, so opening never fires a prompt.
 *
 * The picker never touches provider-specific form state: the carrier's
 * adapter does, from what the drawing emits.
 */

/** A row of the list: the locker and how far it is from the origin. */
export interface LockerResult {
  locker: Locker;
  distanceKm: number | null;
}

export type LockerOrigin = GeoPoint & { kind: 'address' | 'location' | 'postcode' };

/** Rows the list draws at most; the rest is "type more". */
export const LOCKER_LIST_LIMIT = 30;
/** Nearest lockers the map frames around the origin, with no query. */
const NEAREST_FOCUS_COUNT = 5;
const SEARCH_DEBOUNCE_MS = 200;
// Placing an address asks the carrier's own API, so it waits for a
// longer pause than the search through the catalogue.
const GEOCODE_DEBOUNCE_MS = 700;
// Shorter text is a locker name being typed, never an address to place.
const GEOCODE_MIN_LENGTH = 5;

export function useLockerPicker(options: {
  props: {
    carrier: ShippingCarrier;
    initialPostalCode?: string;
    initialCity?: string;
    countryCode?: string;
    /** The compartment size the cart packs into, for a carrier that sizes
     *  its lockers (`QuoteShippingOption.compartmentSize`); `null` lists
     *  them all (a store on BOX NOW's stage network has no sizes). */
    compartmentSize?: number | null;
    /** The quote has not named the size yet: a sizing carrier waits. */
    awaitingSize?: boolean;
  };
  open: Signal<boolean>;
}) {
  const { props, open } = options;
  const { t, te, locale } = useApp().$i18n;

  const activeTab = signal<'list' | 'map'>('map');
  const query = signal('');
  const debouncedQuery = debouncedSignal(query, SEARCH_DEBOUNCE_MS);

  const lockers = signal<Locker[]>([]);
  const loading = signal(false);
  // A carrier that sizes its lockers is waiting for the quote to name the
  // cart's size: the list shows as loading, yet nothing is in flight, so
  // the shopper may close the picker.
  const waitingForSize = signal(false);
  const errorMessage = signal<string | null>(null);
  let abort: AbortController | null = null;
  // What the lockers on screen were loaded for: a carrier and a country,
  // and the cart's size for a carrier that sizes its lockers.
  let loadedFor: string | null = null;

  const location = useShopperLocation();

  // An address the shopper typed that names no locker («Καλαμά 25»): the
  // carrier places it, as typed and then with the checkout's city, which
  // its geocoder needs beside a street. Only after a longer pause, and
  // only while the search still names no locker.
  const place = signal<(GeocodedPlace & { query: string }) | null>(null);
  const placing = signal(false);
  let placeAbort: AbortController | null = null;
  let placingText: string | null = null;
  const misses = reactiveState(new Set<string>());

  async function loadCatalogue(): Promise<void> {
    // Once per country and cart size: the shopper may change the
    // address's country between two openings, and the cart's size can
    // change with the cart.
    const country = (props.countryCode ?? 'GR').toUpperCase();
    const compartmentSize = props.carrier.sizesLockers ? (props.compartmentSize ?? null) : null;
    const waiting = Boolean(props.carrier.sizesLockers && props.awaitingSize);
    // Waiting matches no list: nothing loaded before stays choosable.
    const wanted = waiting ? null : `${props.carrier.code}:${country}:${compartmentSize ?? ''}`;
    if (wanted !== null && loadedFor === wanted && lockers().length > 0) return;
    // Another carrier's or country's lockers, or lockers for another size,
    // must never stay on screen, and stay choosable, while these load or
    // after they failed.
    if (loadedFor !== wanted) {
      lockers.set([]);
      loadedFor = null;
    }
    abort?.abort();
    errorMessage.set(null);
    // A carrier that sizes its lockers waits for the quote to name the
    // cart's size: lockers without it could be ones the order cannot go to.
    waitingForSize.set(waiting);
    if (waiting) {
      abort = null;
      loading.set(true);
      return;
    }
    const controller = new AbortController();
    abort = controller;
    loading.set(true);
    try {
      const loaded = await props.carrier.fetchAll({ country, compartmentSize }, controller.signal);
      // A newer load (another country or size) owns the picker now.
      if (abort !== controller) return;
      lockers.set(loaded);
      loadedFor = wanted;
    } catch (err: unknown) {
      if (abort !== controller || (err instanceof DOMException && err.name === 'AbortError')) return;
      log.warn({ tag: 'shipping/picker', message: 'locker catalogue failed to load', error: err });
      // The server's reason (a throttle names its wait), else ours.
      errorMessage.set(
        describeApiErrorWith(
          err,
          { t: (key, params) => t(key, params ?? {}), te: (key) => te(key) },
          { fallback: t('shipping.locker_picker.error') },
        ).description,
      );
    } finally {
      if (abort === controller) loading.set(false);
    }
  }

  // Every opening starts on the map with an empty search, and asks for
  // the position without a prompt when the shopper already allowed it.
  watch(
    open,
    (isOpen) => {
      if (isOpen) {
        activeTab.set('map');
        query.set('');
        place.set(null);
        misses.clear();
        void loadCatalogue();
        if (location.permission() === 'granted' && location.status() !== 'located') location.locate();
        return;
      }
      abort?.abort();
      abort = null;
      loading.set(false);
      waitingForSize.set(false);
      stopPlacing();
      location.cancel();
    },
    { immediate: true },
  );

  // The permission can resolve after the picker opened (it is read
  // asynchronously) or change while it is open.
  watch(location.permission, (state) => {
    if (open() && state === 'granted' && location.status() === 'idle') location.locate();
  });

  // The address's country can change while the picker is open (a saved
  // address checked late): the catalogue follows it.
  watch(
    () => props.countryCode,
    () => {
      if (open()) void loadCatalogue();
    },
  );

  // The cart's size arrives with the quote, and changes with the cart.
  watch([() => props.compartmentSize, () => props.awaitingSize], () => {
    if (open() && props.carrier.sizesLockers) void loadCatalogue();
  });

  onDestroy(() => {
    abort?.abort();
    placeAbort?.abort();
  });

  // Each locker's search words, folded once per catalogue.
  const searchable = computed(() => lockers().map((locker) => ({ locker, words: lockerSearchWords(locker) })));
  // Typing waits for the pause; clearing (and every opening, which
  // clears) takes effect at once, so no earlier search outlives it.
  const queryWords = computed(() => searchQueryWords(query().trim() ? debouncedQuery() : ''));
  const searching = computed(() => queryWords().length > 0);

  // The search's words matched against each locker, before any origin.
  const textMatches = computed(() =>
    searching()
      ? searchable()
          .filter((entry) => matchesQuery(entry.words, queryWords()))
          .map((entry) => entry.locker)
      : [],
  );

  function stopPlacing(): void {
    placeAbort?.abort();
    placeAbort = null;
    placingText = null;
    placing.set(false);
  }

  async function placeAddress(text: string): Promise<void> {
    placeAbort?.abort();
    const geocode = props.carrier.geocode?.bind(props.carrier);
    if (!geocode) return;
    const controller = new AbortController();
    placeAbort = controller;
    placingText = text;
    placing.set(true);
    try {
      const city = props.initialCity?.trim();
      const attempts =
        city && !foldSearchText(text).includes(foldSearchText(city)) ? [text, `${text} ${city}`] : [text];
      for (const address of attempts) {
        const found = await geocode(address, controller.signal);
        if (placeAbort !== controller) return;
        if (found) {
          place.set({ ...found, query: text });
          return;
        }
      }
      misses.add(text);
    } catch (err: unknown) {
      // An abort (a newer text, a close) is no failure; ofetch wraps it, so
      // the controller tells, not the error's type.
      if (placeAbort !== controller) return;
      // A failed lookup leaves the search as it is: nothing to say beyond
      // "no points found".
      log.warn({ tag: 'shipping/picker', message: 'address lookup failed', error: err });
    } finally {
      if (placeAbort === controller) {
        placeAbort = null;
        placingText = null;
        placing.set(false);
      }
    }
  }

  // A lookup for text the shopper has already changed stops at once,
  // before its city retry, rather than at the next pause.
  watch(query, (text) => {
    if (placingText !== null && placingText !== text.trim()) stopPlacing();
  });

  // Whether the text in the box will be looked up after the pause: the
  // list waits for it instead of saying "nothing found".
  const lookupPending = computed(() => {
    const trimmed = query().trim();
    return (
      Boolean(props.carrier.geocode) &&
      open() &&
      searching() &&
      trimmed.length >= GEOCODE_MIN_LENGTH &&
      textMatches().length === 0 &&
      place()?.query !== trimmed &&
      !misses.has(trimmed)
    );
  });

  watchDebounced(
    query,
    (text) => {
      if (!open()) return;
      const trimmed = text.trim();
      if (place() && place()!.query !== trimmed) place.set(null);
      if (trimmed.length < GEOCODE_MIN_LENGTH || textMatches().length > 0) {
        stopPlacing();
        return;
      }
      if (place()?.query === trimmed || misses.has(trimmed)) return;
      void placeAddress(trimmed);
    },
    { debounce: GEOCODE_DEBOUNCE_MS },
  );

  // The address found for the search being shown, if it is still that one.
  const placed = computed(() =>
    place() && place()!.query === query().trim() && textMatches().length === 0 ? place()! : null,
  );

  const origin = computed<LockerOrigin | null>(() => {
    if (placed()) return { lat: placed()!.lat, lng: placed()!.lng, kind: 'address' };
    if (location.position()) return { ...location.position()!, kind: 'location' };
    const postcode = props.initialPostalCode?.trim();
    const centre = postcode ? postcodeCentre(lockers(), postcode) : null;
    return centre ? { ...centre, kind: 'postcode' } : null;
  });

  // A search lists the lockers it names; one that names none but places
  // an address lists the lockers nearest it, like an origin.
  const listsNearest = computed(() => !searching() || placed() !== null);

  const matches = computed<LockerResult[]>(() => {
    const from = origin();
    const found = !listsNearest() ? textMatches() : from ? lockers() : [];
    const rows = found.map((locker) => ({
      locker,
      distanceKm:
        from && locker.lat !== null && locker.lng !== null
          ? distanceKm(from, { lat: locker.lat, lng: locker.lng })
          : null,
    }));
    return from ? rows.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity)) : rows;
  });

  const results = computed(() => matches().slice(0, LOCKER_LIST_LIMIT));
  const resultsTotal = computed(() => matches().length);

  const pointsOf = (rows: ReadonlyArray<LockerResult>): GeoPoint[] =>
    rows.flatMap(({ locker }) =>
      locker.lat !== null && locker.lng !== null ? [{ lat: locker.lat, lng: locker.lng }] : [],
    );

  /** Where the map should look: the search's matches; else the origin
   *  and the lockers nearest it (a search that found nothing stays
   *  there too, rather than zooming out); else the whole catalogue. */
  let lastFocus: LngLatBox | null = null;
  const focus = computed<LngLatBox | null>(() => {
    const from = origin();
    let next: LngLatBox | null;
    if (!listsNearest() && matches().length > 0) next = boundsOf(pointsOf(matches()));
    else if (from) {
      const nearest = listsNearest() ? matches() : sortedFrom(from);
      next = boundsOf([from, ...pointsOf(nearest.slice(0, NEAREST_FOCUS_COUNT))]);
    }
    // A search that found nothing, with nothing to start from: the map
    // stays where it was.
    else next = searching() ? lastFocus : null;
    lastFocus = next;
    return next;
  });

  function sortedFrom(from: GeoPoint): LockerResult[] {
    return lockers()
      .flatMap((locker) =>
        locker.lat !== null && locker.lng !== null
          ? [{ locker, distanceKm: distanceKm(from, { lat: locker.lat, lng: locker.lng }) }]
          : [],
      )
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }

  const tabs = computed(() => [
    {
      label: t('shipping.locker_picker.tab_list'),
      icon: 'i-lucide-list',
      value: 'list',
    },
    {
      label: t('shipping.locker_picker.tab_map'),
      icon: 'i-lucide-map',
      value: 'map',
    },
  ]);

  function retry(): void {
    void loadCatalogue();
  }

  // "Near me" replaces whatever the box searched for: the map and the
  // list follow the shopper, not the last search.
  function locate(): void {
    query.set('');
    location.locate();
  }

  /** The map's dot and what a screen reader calls it: the shopper's
   *  position, or the address they searched for; a postcode draws none. */
  const here = computed<(GeoPoint & { label: string }) | null>(() => {
    const from = origin();
    if (!from || from.kind === 'postcode') return null;
    const label = from.kind === 'address' && placed() ? placed()!.label : t('shipping.locker_picker.your_location');
    return { lat: from.lat, lng: from.lng, label };
  });

  /** What the list says it is showing, above the rows. */
  const resultsCaption = computed<string | null>(() => {
    if (placed()) return t('shipping.locker_picker.nearest_to_address', { address: placed()!.label });
    if (searching()) {
      return resultsTotal() > LOCKER_LIST_LIMIT
        ? t('shipping.locker_picker.results_more', { shown: LOCKER_LIST_LIMIT, total: resultsTotal() })
        : null;
    }
    if (origin()?.kind === 'location') return t('shipping.locker_picker.nearest_to_you');
    if (origin()?.kind === 'postcode') {
      return t('shipping.locker_picker.nearest_to_postcode', { postalCode: props.initialPostalCode?.trim() ?? '' });
    }
    return null;
  });

  // Why the position is missing, in a line under the search; the search
  // still works whatever it says.
  const locationMessage = computed<string | null>(() => {
    switch (location.status()) {
      case 'denied':
        return t('shipping.locker_picker.location_denied');
      case 'unavailable':
        return t('shipping.locker_picker.location_unavailable');
      default:
        return null;
    }
  });

  const distanceFormat = computed(
    () =>
      new Intl.NumberFormat(locale(), {
        style: 'unit',
        unit: 'kilometer',
        maximumFractionDigits: 1,
      }),
  );

  function formatDistance(km: number): string {
    return distanceFormat().format(km);
  }

  return {
    activeTab,
    tabs,
    query,
    searching,
    lockers,
    loading,
    // Not dismissible while a load is in flight, as before. Waiting for
    // the quote's size loads nothing, so the shopper may close it then.
    dismissible: computed(() => !loading() || waitingForSize()),
    errorMessage,
    retry,
    results,
    resultsCaption,
    focus,
    here,
    placing: computed(() => placing() || lookupPending()),
    canLocate: location.supported,
    locating: computed(() => location.status() === 'locating'),
    locate,
    locationMessage,
    formatDistance,
  };
}
