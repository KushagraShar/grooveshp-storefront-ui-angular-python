import { computed, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { navigateTo } from '@core/routing/navigation';
import { useToast } from '@ui/toast/use-toast';
import { handleAllAuthClientError } from '@app/utils/error';
import useAllAuthAccount from './use-all-auth-account';
import { useRecoveryCodeSet } from './use-recovery-codes';
import type { ToastInput } from './use-recovery-codes';

/**
 * Replace the recovery codes with a new set. While codes are left,
 * generating cancels every one of them, so the shopper confirms that
 * first (`confirmed`); with none left there is nothing to lose and
 * nothing to confirm (`ready`). Until the set has been read nothing is
 * ready: an unread set is not an empty one. The new set is shown on the
 * codes page.
 *
 * `generate()` resolves `true` once the new set exists, so the component
 * can announce it. Await it in the component's `asyncSetup`.
 */
export async function useRecoveryCodesRegeneration(options: {
  /** The success toast, in the drawing's own words. */
  generated: () => ToastInput;
}) {
  const { generateRecoveryCodes } = useAllAuthAccount();
  const toast = useToast();
  const localePath = useLocalePath();

  const { read, unused } = await useRecoveryCodeSet();

  const confirmed = signal(false);
  const loading = signal(false);

  const hasCodes = computed(() => unused() > 0);
  const ready = computed(() => read() && (!hasCodes() || confirmed()));

  async function generate(): Promise<boolean> {
    if (!ready()) return false;
    loading.set(true);
    try {
      await generateRecoveryCodes();
      toast.add(options.generated());
      await navigateTo(localePath('account-2fa-recovery-codes'));
      return true;
    } catch (error) {
      handleAllAuthClientError(error);
      return false;
    } finally {
      loading.set(false);
    }
  }

  return { unused, hasCodes, confirmed, loading, ready, generate };
}
