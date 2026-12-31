import { computed } from '@angular/core';
import type { AllAuthProvider } from '@shared/openapi-allauth/types.gen';
import { usableSocialProviders } from '@shared/utils/social-providers';
import { useAuthStore } from '@app/stores/auth';
import useAllAuthAuthentication from './use-all-auth-authentication';
import { keepMarketingOptOutForProvider } from './use-marketing-opt-out';

/**
 * The social sign-in providers a shopper can actually use on this store
 * (`usableSocialProviders`). The sign-in and sign-up pages ask this one
 * list both whether to draw the "or" divider and which buttons to draw
 * under it. Counting every listed provider, usable or not, left a divider
 * and a heading over an empty row on a store with none set up.
 *
 * `signIn(provider)` starts a sign-in with one of them through the
 * storefront's own OAuth route (`providerRedirect`). It may make an account, so
 * a refusal of marketing email ticked in this visit is kept for it first.
 */
export function useSocialProviders() {
  const authStore = useAuthStore();
  const { config } = authStore;

  const providers = computed<AllAuthProvider[]>(() => usableSocialProviders(config()));

  const { providerRedirect } = useAllAuthAuthentication();

  function signIn(provider: AllAuthProvider) {
    keepMarketingOptOutForProvider();
    providerRedirect(provider);
  }

  return { providers, hasProviders: computed(() => providers().length > 0), signIn };
}
