import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccountSubscriptionsStoreEmailsList } from '@app/components/variants/webside/account/subscriptions/store-emails-list';
import { WebsideAccountSubscriptionsSubscriptionTopicsList } from '@app/components/variants/webside/account/subscriptions/subscription-topics-list';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './subscriptions.i18n';

@Component({
  selector: 'app-webside-storefront-account-subscriptions',
  imports: [
    WebsideAccountAreaPageWrapper,
    WebsideAccountSubscriptionsStoreEmailsList,
    WebsideAccountSubscriptionsSubscriptionTopicsList,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  template: `
    <app-webside-account-area-page-wrapper
      [rootClass]="cx('flex flex-col gap-4 md:mt-1 md:gap-8 md:p-0!', rootClass())"
      [rootAttrs]="rootAttrs()"
    >
      <app-webside-page-title [text]="i18n.t('title')" rootClass="md:mt-0" />
      <div class="mb-2 text-sm text-muted">{{ i18n.t('description') }}</div>
      <app-webside-account-subscriptions-subscription-topics-list />
      <app-webside-account-subscriptions-store-emails-list />
    </app-webside-account-area-page-wrapper>
  `,
})
export class WebsideStorefrontAccountSubscriptions {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Account/Subscriptions', MESSAGES);

  constructor() {
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => this.i18n.t('title') });
  }
}
