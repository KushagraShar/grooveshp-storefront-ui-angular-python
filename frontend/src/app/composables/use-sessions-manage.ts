import { signal } from '@angular/core';
import { onMounted } from '@core/lifecycle';
import { useToast } from '@ui/toast/use-toast';
import type { AllAuthSession } from '@shared/openapi-allauth/types.gen';
import { useAuthStore } from '@app/stores/auth';
import { handleAllAuthClientError } from '@app/utils/error';
import useAllAuthSessions from './use-all-auth-sessions';
import type { ToastInput } from './use-recovery-codes';
import { useSameShopper } from './use-same-shopper';

/**
 * Where the shopper is signed in: the auth store's sessions, refreshed on
 * mount, and signing out of any of them. `signOut` is one at a time
 * (`busy` is the key of the one in flight: a session id, or `'others'`),
 * replaces the list with the sessions allauth answers with and toasts
 * `signedOut(count)`. It resolves `true` when the sessions were ended.
 */
export function useSessionsManage(options: { signedOut: (count: number) => ToastInput }) {
  const { deleteSession } = useAllAuthSessions();
  const toast = useToast();
  const authStore = useAuthStore();
  const { sessions, otherSessions } = authStore;
  const askedByShopper = useSameShopper();

  onMounted(() => {
    authStore.setupSessions();
  });

  const busy = signal<number | 'others' | null>(null);

  async function signOut(targets: AllAuthSession[], key: number | 'others'): Promise<boolean> {
    busy.set(key);
    const sameShopper = askedByShopper();
    try {
      const remaining = await deleteSession({ sessions: targets.map((session) => session.id) });
      if (remaining && sameShopper()) sessions.set(remaining.data);
      toast.add(options.signedOut(targets.length));
      return true;
    } catch (error) {
      handleAllAuthClientError(error);
      return false;
    } finally {
      busy.set(null);
    }
  }

  return { sessions, otherSessions, busy, signOut };
}
