import { computed } from '@angular/core';
import { isClient } from '@core/platform';
import { useScriptClarity } from '@core/scripts';
import { useTenantStore } from '@app/stores/tenant';
import { useStorageConsent } from './use-storage-consent';

/**
 * Microsoft Clarity's custom events and tags, so a recording can be found
 * by what the shopper did: bought something (`purchase`) or stopped at a
 * checkout step (`checkout_step`). The dashboard turns the event into a
 * smart event and the tag into a filter
 * (learn.microsoft.com/clarity/setup-and-installation/clarity-api).
 *
 * Both calls are sent only with the shopper's analytics consent and on an
 * address that holds no secret (`useStorageConsent`), the rule
 * `setupClarityConsent` and GA4's `canTrack` follow: a call made before
 * then would wait in the script proxy's queue and go out once consent
 * arrives. The purchase is reported on the public `/checkout/success`
 * (`useCheckoutSuccess`); the private payment return link forwards there.
 *
 * `trigger: 'manual'` and `bundle: false` are load-bearing here as in
 * `useMetaPixel`: unhead re-arms the trigger of every duplicate
 * `useScript` call, and one without a trigger would load the script before
 * the consent does.
 */
export function useClarity() {
  // Tenant-only, like the registration: a shared project would mix the
  // recordings of every merchant's shoppers.
  const projectId = useTenantStore().clarityProjectId();
  const allowed = useStorageConsent('analytics_storage');

  const proxy =
    projectId && isClient
      ? useScriptClarity({
          id: projectId,
          scriptOptions: { trigger: 'manual' },
        }).proxy
      : undefined;

  const canTrack = computed(() => !!proxy && allowed());

  /** The shopper bought something: the event the dashboard's smart event listens for. */
  const trackPurchase = () => {
    if (canTrack()) proxy?.clarity('event', 'purchase');
  };

  /** The step of the checkout the shopper is on, as a tag to filter recordings by. */
  const setCheckoutStep = (step: string) => {
    if (canTrack()) proxy?.clarity('set', 'checkout_step', step);
  };

  return { canTrack, trackPurchase, setCheckoutStep };
}
