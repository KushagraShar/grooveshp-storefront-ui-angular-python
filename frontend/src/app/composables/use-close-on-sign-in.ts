import type { WritableSignal } from '@angular/core';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';

/**
 * A sign-in dialog closes itself once the session arrives, and at once when
 * it arrived first: a lazily loaded dialog can mount after another tab has
 * signed the shopper in.
 */
export function useCloseOnSignIn(isOpen: WritableSignal<boolean>) {
  const { loggedIn } = useUserSession();

  watch(
    loggedIn,
    () => {
      if (loggedIn()) {
        isOpen.set(false);
      }
    },
    { immediate: true },
  );
}
