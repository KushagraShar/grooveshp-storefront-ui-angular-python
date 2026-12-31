import { useApp } from '@core/app-context';
import { useCheckoutReminderStore } from '@app/stores/checkout-reminder';
import type { CheckoutReminderFailure } from '@app/stores/checkout-reminder';
import { useApiError } from './use-api-error';

/**
 * What the checkout's details step and its reminder box
 * (`components/checkout/reminder-opt-in.ts`) ask of the reminder's consent
 * (`useCheckoutReminderStore`), with a toast for what did not go through. Not a
 * method of the box: the step must be able to take a consent back before the
 * box has mounted, and the answer may come after the step is gone.
 */
export function useCheckoutReminder() {
  const store = useCheckoutReminderStore();
  const { notify } = useApiError();
  const { t } = useApp().$i18n;

  function report(failure: CheckoutReminderFailure | null) {
    if (!failure) return;
    notify('checkout:reminder', failure.error, { title: t(`reminder.failed.${failure.kind}`) });
  }

  /** The email field holds `email` for good: call it on its `change`, never on a keystroke. */
  function commit(email: string) {
    void store.commit(email).then(report);
  }

  /** The shopper ticked or unticked the box, with `email` in the field. */
  function setTicked(value: boolean, email: string) {
    void store.setTicked(value, email).then(report);
  }

  return { commit, setTicked };
}
