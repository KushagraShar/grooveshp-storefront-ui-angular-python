import { Component, computed, input, output } from '@angular/core';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { NotificationCategory, NotificationUserDetail } from '@shared/openapi/types.gen';
import { ShopTime } from '@app/components/shop-time';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { extractTranslated } from '@app/utils/translate';
import { MESSAGES } from './item.i18n';

const CATEGORY_ICON: Record<NotificationCategory, string> = {
  ORDER: 'i-lucide-shopping-bag',
  PAYMENT: 'i-lucide-credit-card',
  SHIPPING: 'i-lucide-truck',
  CART: 'i-lucide-shopping-cart',
  PRODUCT: 'i-lucide-package',
  ACCOUNT: 'i-lucide-user',
  SECURITY: 'i-lucide-lock',
  PROMOTION: 'i-lucide-tag',
  SYSTEM: 'i-lucide-settings',
  REVIEW: 'i-lucide-message-square',
  WISHLIST: 'i-lucide-heart',
  SUPPORT: 'i-lucide-life-buoy',
  NEWSLETTER: 'i-lucide-mail',
  RECOMMENDATION: 'i-lucide-sparkles',
};

/**
 * One notification on the account's Notifications page, as the board
 * draws it: an icon tile for what it is about, its title and message
 * (one button that opens it), when it arrived, a dot while it is unread,
 * and a button that flips it between read and unread. An unread row has a
 * stronger ring.
 */
@Component({
  selector: 'app-account-notifications-item',
  imports: [ShopTime, UiButton, UiIcon, UiTooltip],
  host: { 'data-host': '' },
  templateUrl: './item.html',
})
export class AccountNotificationsItem {
  readonly row = input.required<NotificationUserDetail>();

  readonly opened = output<void>();
  readonly toggled = output<void>();

  protected readonly extractTranslated = extractTranslated;

  protected readonly i18n = useStoreI18n('components/Account/Notifications/Item', MESSAGES);

  protected readonly icon = computed(() => {
    const category = this.row().notification?.category;
    return (category && CATEGORY_ICON[category]) || 'i-lucide-bell';
  });

  protected readonly toggleLabel = computed(() =>
    this.row().seen ? this.i18n.t('mark_unseen') : this.i18n.t('mark_seen'),
  );

  // The button's accessible name says which notification it changes: two
  // rows in the same state would otherwise both read "Mark as read".
  protected readonly toggleName = computed(() =>
    this.i18n.t(this.row().seen ? 'mark_unseen_named' : 'mark_seen_named', {
      title: extractTranslated(this.row().notification, 'title', this.i18n.locale()) ?? '',
    }),
  );
}
