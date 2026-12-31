import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { AccountPageHeader } from '@app/components/account/page-header';
import { AccountSubscriptionsStoreEmailsList } from '@app/components/account/subscriptions/store-emails-list';
import { AccountSubscriptionsSubscriptionTopicsList } from '@app/components/account/subscriptions/subscription-topics-list';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './subscriptions.i18n';

/**
 * The account's email topics: what the store may send beyond the order
 * and security emails, one switch per topic the merchant defines.
 *
 * "Always sent" is true by construction: no order, shipping or
 * authentication email consults a subscription topic.
 */
@Component({
  selector: 'app-storefront-account-subscriptions',
  imports: [
    AccountPageHeader,
    AccountSubscriptionsStoreEmailsList,
    AccountSubscriptionsSubscriptionTopicsList,
    UiAttrs,
  ],
  host: { 'data-host': '' },
  template: `
    <div class="flex flex-col gap-6" [class]="cx(rootClass())" [uiAttrs]="rootAttrs()">
      <app-account-page-header [title]="i18n.t('title')" [lead]="i18n.t('lead')" />
      <app-account-subscriptions-subscription-topics-list />
      <app-account-subscriptions-store-emails-list />
    </div>
  `,
})
export class StorefrontAccountSubscriptions {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/Account/Subscriptions', MESSAGES);

  constructor() {
    useHead({ title: () => this.i18n.t('title') });
  }
}
