import { computed } from '@angular/core';
import { definePlugin } from '@core/app-context';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { resetB2BPricing } from '@app/composables/use-b2b-pricing';

/**
 * Resets the per-identity wholesale-price state on EVERY auth
 * transition (login, logout, user switch) — without this, useState
 * survives client-side navigation and a shared device keeps showing
 * the previous customer's price tier after logout, or serves user A's
 * tier to user B in the same tab.
 *
 * Watching the derived identity (rather than the auth:change hook)
 * also catches the async session restore on cached pages, which
 * flips `loggedIn` without any auth action.
 */
export default definePlugin(() => {
  const { loggedIn, user } = useUserSession();

  const identity = computed(() => (loggedIn() ? String(user()?.id ?? 'user') : 'anon'));

  watch(identity, (next, previous) => {
    if (next !== previous) {
      resetB2BPricing();
    }
  });
});
