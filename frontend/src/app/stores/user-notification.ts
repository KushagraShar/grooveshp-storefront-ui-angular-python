import { computed, signal } from '@angular/core';
import { log } from '@core/log';
import { useUserSession } from '@core/session';
import { defineStore } from '@core/store';
import type { NotificationUserDetail } from '@shared/openapi/types.gen';
import type { Pagination } from '@shared/types/pagination';
import { useSameShopper } from '@app/composables/use-same-shopper';
import useUserNotification from '@app/composables/use-user-notification';

export const useUserNotificationStore = defineStore('userNotification', () => {
  // The user-account notifications endpoint returns ``NotificationUserDetail``
  // rows (nested ``notification`` object + ``UserDetails``) so the bell
  // and the dedicated page can render title/message without a second
  // fetch. The store doesn't care about the user subfield — only the
  // ``notification`` id, used to invalidate the bell's ``getNotifications``
  // ID-based lookup.
  const notifications = signal<Pagination<NotificationUserDetail> | undefined>(undefined);

  const notificationIds = computed(() => {
    if (!notifications() || !notifications()!.results) {
      return [];
    }
    return notifications()!.results.map((notification) => notification.notification.id);
  });

  const setupNotifications = async () => {
    const { loggedIn, user } = useUserSession();
    if (!loggedIn()) {
      return;
    }

    const sameShopper = useSameShopper()();

    try {
      const { getNotifications } = useUserNotification();
      const data = await getNotifications(user()?.id);

      if (data && sameShopper()) {
        notifications.set(data);
      }
    } catch (err) {
      log.error({ action: 'notifications:setup', error: err });
    }
  };

  const clearNotificationsState = () => {
    notifications.set(undefined);
  };

  return {
    notifications,
    notificationIds,
    setupNotifications,
    clearNotificationsState,
  };
});
