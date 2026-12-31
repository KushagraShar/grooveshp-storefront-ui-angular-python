import { computed } from '@angular/core';
import type { ElementTarget } from '@core/browser';
import { watch } from '@core/reactivity';
import type { ApiV1RecommendationsRetrieveResponse, SurfaceEnum } from '@shared/openapi/types.gen';
import { payloadCachedData } from '@app/utils/payload-cached-data';
import { useApi } from './use-api';
import { useRecommendationTracking } from './use-recommendation-tracking';
import { useStoreFeature } from './use-store-feature';

/**
 * The recommendation engine's answer for a suggestion strip, and the
 * feedback loop that goes with it (`components/product/suggestions.ts` and the
 * tenants' own drawing of it).
 *
 * SSR-rendered: our `/api` caches the answer per (seed, surface), so the page
 * pays a cache hit, not a Django round trip. A basket of seeds (`seedIds`: the
 * cart's product ids) is asked for when the strip is shown, not carried by
 * every cart read, and again whenever the basket changes; an empty basket asks
 * nothing. Call it from a component's setup, whose template marks what holds
 * the products `#suggestionStrip`: they count as shown once it is seen (`useListVisibility`).
 */
export function useProductSuggestions(props: SuggestionsRequest, suggestionStrip: ElementTarget) {
  const { answer, fetches } = useSuggestionsAnswer(props);
  const { data: served, refresh } = answer;
  // `enabled` only blocks the runs it covers: it does not start one when it
  // turns true, so a basket that changed while the strip was switched off
  // (the closed cart drawer) is asked for when it is switched on.
  watch(fetches, (on) => {
    if (on) refresh();
  });
  // The route's response type comes from the generated Zod schema; the contract
  // type is what the cards and the tracker are written against.
  const data = computed(() => served() as ApiV1RecommendationsRetrieveResponse | null);

  // Feedback loop. The impression is reported once the strip is seen
  // with items: "shown", not "served", and its answer
  // names the showing's id, which this strip's clicks carry (the body,
  // cached and shared, names none). A click is any interaction with a
  // card — the link, the photograph or "add to cart" — captured on the
  // card.
  const { trackImpressionWhenShown, trackClick } = useRecommendationTracking(props.surface, props.seedId);
  trackImpressionWhenShown(data, suggestionStrip);
  const onCardClick = (position: number) => {
    const item = data()?.items[position];
    if (item) trackClick(item, position);
  };

  return { data, onCardClick };
}

interface SuggestionsRequest {
  /** Which slot the engine answers for. */
  surface: SurfaceEnum;
  /** The product the shopper is looking at; absent, the store-wide answer. */
  seedId?: number;
  limit?: number;
  /** The basket the engine answers for, e.g. the cart's product ids. */
  seedIds?: readonly number[];
  /** Whether the strip asks at all (the cart drawer, while it is closed). */
  enabled?: boolean;
}

/**
 * The engine's answer alone, as `useProductSuggestions` reads it: for what
 * waits for it before the strip is drawn (`useCartSuggestions`). One request,
 * whoever asks first.
 */
export function useSuggestionsAnswer(props: SuggestionsRequest) {
  // The engine recommends catalogue products: none without the catalogue.
  const catalogueEnabled = useStoreFeature('catalogue');
  // A basket with nothing in it has no seed: Django refuses the surface.
  const fetches = computed(
    () => catalogueEnabled() && (props.enabled ?? true) && (props.seedIds === undefined || props.seedIds.length > 0),
  );
  // Sorted, as the route keys its cache entry by the sorted seeds.
  const seeds = computed(() => (props.seedIds ? props.seedIds.toSorted((a, b) => a - b).join(',') : undefined));
  // The seed is fixed for the component's lifetime: the page remounts it per
  // product. No seed: the store-wide route.
  const url =
    typeof props.seedId === 'number'
      ? (`/api/products/${props.seedId}/recommendations` as const)
      : ('/api/recommendations' as const);
  const answer = useApi(url, {
    key: `recommendations:${props.surface}:${props.seedId ?? 'store'}:${props.limit ?? ''}`,
    query: computed(() => ({
      surface: props.surface,
      ...(typeof props.limit === 'number' ? { limit: props.limit } : {}),
      ...(seeds() ? { seeds: seeds()! } : {}),
    })),
    enabled: fetches,
    default: () => null,
    // The strip hydrates on visibility: its setup runs after the app has
    // finished hydrating, when the payload is no longer read by default, so the
    // server would draw a full strip and the client start from nothing. See
    // app/utils/payload-cached-data.ts.
    getCachedData: payloadCachedData,
  });
  return { answer, fetches };
}
