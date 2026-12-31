import { Component, input, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiChip } from '@ui/chip/chip';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { UiPopover } from '@ui/popover/popover';
import { ShopTime } from '@app/components/shop-time';
import { useNotificationsBell } from '@app/composables/use-notifications-bell';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { notificationCategoryIcon } from '@app/utils/notification-icon';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './notifications-bell.i18n';

const POPOVER_UI = { content: 'w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-[1.25rem] p-0' };

/**
 * The header's notification bell: a dot while something is unread, and a
 * popover with the latest notifications, a "Mark all read" and a way to
 * the full list.
 *
 * Opening a notification marks it read and goes to its link; one without
 * a link is only marked read.
 */
@Component({
  selector: 'app-user-notifications-bell',
  imports: [LinkTo, ShopTime, UiButton, UiChip, UiIcon, UiPopover, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './notifications-bell.html',
})
export class UserNotificationsBell {
  readonly rootClass = input<ClassValue>();

  protected readonly String = String;
  protected readonly notificationCategoryIcon = notificationCategoryIcon;
  protected readonly extractTranslated = extractTranslated;
  protected readonly POPOVER_UI = POPOVER_UI;

  protected readonly i18n = useStoreI18n('components/User/NotificationsBell', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly open = signal(false);

  protected readonly notificationsBell = useNotificationsBell({
    close: () => {
      this.open.set(false);
    },
  });
}
