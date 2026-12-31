import { Component, computed, input, output } from '@angular/core';
import { useId } from '@core/id';
import type { SubscriptionTopic, TopicCategory, UserSubscription } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUserSubscriptions } from '@app/composables/use-user-subscriptions';
import { MESSAGES } from './subscription-category-group.i18n';
import { AccountSubscriptionsSubscriptionTopicCard } from './subscription-topic-card';

@Component({
  selector: 'app-account-subscriptions-subscription-category-group',
  imports: [AccountSubscriptionsSubscriptionTopicCard],
  host: { 'data-host': '' },
  templateUrl: './subscription-category-group.html',
})
export class AccountSubscriptionsSubscriptionCategoryGroup {
  readonly category = input.required<TopicCategory>();
  readonly topics = input.required<SubscriptionTopic[]>();
  readonly subscriptions = input.required<UserSubscription[]>();

  readonly subscribe = output<number>();
  readonly unsubscribe = output<number>();

  private readonly i18n = useStoreI18n('components/Account/subscriptions/SubscriptionCategoryGroup', MESSAGES);
  protected readonly headingId = useId();

  protected readonly categoryLabel = computed(() => {
    return this.i18n.t(`categories.${this.category()}`);
  });

  // The composable's rule: a row Django keeps after an unsubscribe link or
  // a bounce is no subscription, and its switch reads off.
  private readonly userSubscriptions = useUserSubscriptions();

  protected readonly isTopicSubscribed = (topicId: number) =>
    this.userSubscriptions.isSubscribed(this.subscriptions(), topicId);
  private readonly getSubscriptionId = (topicId: number) =>
    this.userSubscriptions.getSubscriptionByTopicId(this.subscriptions(), topicId)?.id;

  protected readonly handleSubscribe = (topicId: number) => {
    this.subscribe.emit(topicId);
  };

  protected readonly handleUnsubscribe = (topicId: number) => {
    const subscriptionId = this.getSubscriptionId(topicId);
    if (subscriptionId) {
      this.unsubscribe.emit(subscriptionId);
    }
  };
}
