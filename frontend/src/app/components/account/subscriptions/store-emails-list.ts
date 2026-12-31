import { Component } from '@angular/core';
import { useId } from '@core/id';
import { UiSwitch } from '@ui/switch/switch';
import { AccountLoadError } from '@app/components/account/load-error';
import { useEmailPreferences } from '@app/composables/use-email-preferences';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './store-emails-list.i18n';

/**
 * "Store emails": the marketing emails the store sends without a topic
 * subscription, one switch each, and apart from them whether it may pick who
 * gets a newsletter by what they bought (`useEmailPreferences`). A store that
 * offers neither shows nothing.
 */
@Component({
  selector: 'app-account-subscriptions-store-emails-list',
  imports: [AccountLoadError, UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './store-emails-list.html',
})
export class AccountSubscriptionsStoreEmailsList {
  protected readonly i18n = useStoreI18n('components/Account/subscriptions/StoreEmailsList', MESSAGES);
  protected readonly emailPreferences = useEmailPreferences();
  protected readonly headingId = useId();
}
