import { Component, computed } from '@angular/core';
import { countTo } from '@core/collections';
import { log } from '@core/log';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { TopicCategory } from '@shared/openapi/types.gen';
import { AccountLoadError } from '@app/components/account/load-error';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useSubscriptionTopics } from '@app/composables/use-subscription-topics';
import { useUserSubscriptions } from '@app/composables/use-user-subscriptions';
import { AccountSubscriptionsSubscriptionCategoryGroup } from './subscription-category-group';
import { MESSAGES } from './subscription-topics-list.i18n';

@Component({
  selector: 'app-account-subscriptions-subscription-topics-list',
  imports: [AccountLoadError, AccountSubscriptionsSubscriptionCategoryGroup, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './subscription-topics-list.html',
})
export class AccountSubscriptionsSubscriptionTopicsList {
  protected readonly countTo = countTo;

  protected readonly i18n = useStoreI18n('components/Account/subscriptions/SubscriptionTopicsList', MESSAGES);

  // Fetch data at component setup level using composables
  private readonly subscriptionTopics = useSubscriptionTopics();

  private readonly userSubscriptions = useUserSubscriptions();

  // Call composable methods at setup level and destructure AsyncData results
  private readonly fetchTopics = this.subscriptionTopics.fetchTopics();

  protected readonly fetchSubscriptions = this.userSubscriptions.fetchSubscriptions();

  // Compute loading state from status values
  protected readonly loading = computed(
    () => this.fetchTopics.status() === 'pending' || this.fetchSubscriptions.status() === 'pending',
  );

  protected readonly error = computed(() => this.fetchTopics.error() || this.fetchSubscriptions.error());
  protected readonly retry = () => Promise.all([this.fetchTopics.refresh(), this.fetchSubscriptions.refresh()]);
  protected readonly hasTopics = computed(() => this.fetchTopics.data() && this.fetchTopics.data()!.length > 0);

  // Use helper function with data arrays
  protected readonly groupedByCategory = computed(() =>
    this.subscriptionTopics.groupByCategory(this.fetchTopics.data()),
  );

  protected readonly categoriesWithTopics = computed(() => {
    return Object.entries(this.groupedByCategory())
      .filter(([_, topics]) => topics.length > 0)
      .map(([category]) => category as TopicCategory);
  });

  protected readonly handleSubscribe = async (topicId: number) => {
    try {
      await this.userSubscriptions.subscribe(topicId);
    } catch (err) {
      log.error({ action: 'subscription:subscribe', error: err });
    }
  };

  protected readonly handleUnsubscribe = async (subscriptionId: number) => {
    try {
      await this.userSubscriptions.unsubscribe(subscriptionId);
    } catch (err) {
      log.error({ action: 'subscription:unsubscribe', error: err });
    }
  };
}
