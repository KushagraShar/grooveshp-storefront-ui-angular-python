import { Component } from '@angular/core';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiCard } from '@ui/card/card';
import { UiIcon } from '@ui/icon/icon';
import { UiSwitch } from '@ui/switch/switch';
import { useEmailPreferences } from '@app/composables/use-email-preferences';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './store-emails-list.i18n';

/**
 * webside's "Store emails": the marketing emails the store sends without a
 * topic subscription, one card each, and apart from them whether it may pick
 * who gets a newsletter by what they bought (`useEmailPreferences`). A store
 * that offers neither shows nothing.
 */
@Component({
  selector: 'app-webside-account-subscriptions-store-emails-list',
  imports: [UiAlert, UiBadge, UiCard, UiIcon, UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './store-emails-list.html',
})
export class WebsideAccountSubscriptionsStoreEmailsList {
  protected readonly i18n = useStoreI18n('components/variants/webside/Account/subscriptions/StoreEmailsList', MESSAGES);
  protected readonly emailPreferences = useEmailPreferences();
}
