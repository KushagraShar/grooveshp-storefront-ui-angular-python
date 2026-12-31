import { Component, computed, input, output } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiIcon } from '@ui/icon/icon';
import type { SubscriptionTopic, TopicCategory, UserSubscription } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUserSubscriptions } from '@app/composables/use-user-subscriptions';
import { MESSAGES } from './subscription-category-group.i18n';
import { WebsideAccountSubscriptionsSubscriptionTopicCard } from './subscription-topic-card';

@Component({
  selector: 'app-webside-account-subscriptions-subscription-category-group',
  imports: [UiBadge, UiIcon, WebsideAccountSubscriptionsSubscriptionTopicCard],
  host: { 'data-host': '' },
  templateUrl: './subscription-category-group.html',
})
export class WebsideAccountSubscriptionsSubscriptionCategoryGroup {
  readonly category = input.required<TopicCategory>();
  readonly topics = input.required<SubscriptionTopic[]>();
  readonly subscriptions = input.required<UserSubscription[]>();

  readonly subscribe = output<number>();
  readonly unsubscribe = output<number>();

  private readonly i18n = useStoreI18n(
    'components/variants/webside/Account/subscriptions/SubscriptionCategoryGroup',
    MESSAGES,
  );

  protected readonly categoryLabel = computed(() => {
    return this.i18n.t(`categories.${this.category()}`);
  });

  protected readonly categoryIcon = computed(() => {
    const iconMap: Record<TopicCategory, string> = {
      MARKETING: 'i-heroicons-megaphone',
      PRODUCT: 'i-heroicons-cube',
      ACCOUNT: 'i-heroicons-user-circle',
      SYSTEM: 'i-heroicons-cog-6-tooth',
      NEWSLETTER: 'i-heroicons-newspaper',
      PROMOTIONAL: 'i-heroicons-gift',
      OTHER: 'i-heroicons-ellipsis-horizontal-circle',
    };
    return iconMap[this.category()] || 'i-heroicons-ellipsis-horizontal-circle';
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
