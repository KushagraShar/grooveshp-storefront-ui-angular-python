import { computed } from '@angular/core';
import { useAsyncData } from '@core/async-data';
import { useMounted } from '@core/browser';
import { useUserSession } from '@core/session';
import { useUserNotificationStore } from '@app/stores/user-notification';
import useUserNotification from './use-user-notification';

/**
 * How many of the shopper's notifications are unseen — the bell's dot
 * and the account navigation's count read this one key, so they always
 * agree.
 *
 * An aggregate over the whole history (the notification list is
 * paginated), so it has its own endpoint, refetched whenever the
 * notification store changes — reading or marking one updates both.
 * Client-only and lazy: neither reader needs it for the first paint. A
 * reader counts none until it is mounted: the answer one of them asked for
 * can be in before another has hydrated, which would then draw a count the
 * server's HTML does not have.
 */
export function useUnseenNotificationsCount() {
  const { getUnseenCount } = useUserNotification();
  const { loggedIn } = useUserSession();
  const { notifications } = useUserNotificationStore();

  const { data, status } = useAsyncData('unseenNotificationsCount', () => getUnseenCount(), {
    enabled: loggedIn,
    watch: [notifications],
    server: false,
    lazy: true,
  });

  const mounted = useMounted();
  const count = computed(() => (mounted() && data() && 'count' in data()! ? data()!.count : 0));
  const pending = computed(() => status() === 'pending');

  return { count, pending };
}
