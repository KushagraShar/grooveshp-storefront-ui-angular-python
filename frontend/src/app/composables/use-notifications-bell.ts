import { computed } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { navigateTo } from '@core/routing/navigation';
import { useUserSession } from '@core/session';
import { useUserNotificationStore } from '@app/stores/user-notification';
import { pathLocation } from '@app/utils/route';
import { useUnseenNotificationsCount } from './use-unseen-notifications-count';
import useUserNotification from './use-user-notification';

/**
 * The header bell's notifications: the store's latest rows
 * (`userNotifications`, the detail-serialised ones: `markAsSeen` takes the
 * `NotificationUser` ids they carry beside the nested notification), the
 * unseen count behind its dot (`show`, `pending`: one key shared with the
 * account navigation) and what a shopper does with them.
 *
 * Opening a notification (`close` shuts the bell) marks it seen and goes to
 * its link; one without a link is only marked seen. A link is a
 * locale-neutral storefront path (Django stores no host and no locale:
 * `Notification.link`, `validate_storefront_path`), opened in the shopper's
 * locale.
 */
export function useNotificationsBell(options: { close: () => void }) {
  const localePath = useLocalePath();
  const { markAsSeen, markAllSeen } = useUserNotification();
  const userNotificationStore = useUserNotificationStore();
  const { notifications } = userNotificationStore;
  const { setupNotifications } = userNotificationStore;
  const { loggedIn } = useUserSession();
  const { count: unseenCount, pending } = useUnseenNotificationsCount();

  // Defensive bootstrap: if the `setup` plugin's idle callback couldn't
  // populate the store (one of its sibling calls rejected, idle callback
  // never fired, etc.) the bell would show "no notifications" even when
  // the unseen-count endpoint returns a positive number. Loading here as
  // a no-op when already populated keeps the bell self-consistent.
  onMounted(() => {
    if (!loggedIn()) return;
    if (notifications() && notifications()!.results?.length) return;
    setupNotifications().catch((err) =>
      log.warn({ tag: 'notifications:bell', message: 'self-bootstrap failed', error: err }),
    );
  });

  const show = computed(() => unseenCount() > 0);

  const userNotifications = computed(() => notifications()?.results ?? []);

  const onNotificationClick = async (notificationUserId: number, link?: string | null) => {
    options.close();
    if (link) {
      markAsSeen([notificationUserId]).catch(() => {});
      setupNotifications().catch(() => {});
      await navigateTo(localePath(pathLocation(link)));
      return;
    }
    await markAsSeen([notificationUserId]);
    await setupNotifications();
  };

  const onMarkAllRead = async () => {
    await markAllSeen();
    await setupNotifications();
  };

  return { userNotifications, show, pending, onNotificationClick, onMarkAllRead };
}
