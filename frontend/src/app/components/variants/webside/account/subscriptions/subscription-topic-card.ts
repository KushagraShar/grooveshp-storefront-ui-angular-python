import { booleanAttribute, Component, computed, input, output, signal } from '@angular/core';
import { onDestroy } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiSwitch } from '@ui/switch/switch';
import type { SubscriptionTopic, TopicCategory } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './subscription-topic-card.i18n';

@Component({
  selector: 'app-webside-account-subscriptions-subscription-topic-card',
  imports: [UiBadge, UiCard, UiIcon, UiSlot, UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './subscription-topic-card.html',
})
export class WebsideAccountSubscriptionsSubscriptionTopicCard {
  readonly topic = input.required<SubscriptionTopic>();
  readonly isSubscribed = input.required<boolean>();
  readonly loading = input(false, { transform: booleanAttribute });

  readonly subscribe = output<void>();
  readonly unsubscribe = output<void>();

  protected readonly i18n = useStoreI18n(
    'components/variants/webside/Account/subscriptions/SubscriptionTopicCard',
    MESSAGES,
  );
  private readonly localLoading = signal(false);
  private readonly timeoutId = signal<ReturnType<typeof setTimeout> | null>(null);
  protected readonly isToggling = computed(() => this.loading() || this.localLoading());

  protected readonly handleToggle = (checked: boolean) => {
    if (this.isToggling()) return;

    this.localLoading.set(true);

    if (checked) {
      this.subscribe.emit();
    } else {
      this.unsubscribe.emit();
    }

    if (this.timeoutId()) clearTimeout(this.timeoutId()!);
    this.timeoutId.set(
      setTimeout(() => {
        this.localLoading.set(false);
        this.timeoutId.set(null);
      }, 500),
    );
  };

  // What the card's heading says, and its switch with it.
  protected readonly name = computed(() => this.topic().translations[this.i18n.locale()]?.name || this.topic().slug);

  protected readonly categoryColor = computed(() => {
    const colorMap: Record<
      TopicCategory,
      'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'
    > = {
      MARKETING: 'primary',
      PRODUCT: 'info',
      ACCOUNT: 'secondary',
      SYSTEM: 'warning',
      NEWSLETTER: 'success',
      PROMOTIONAL: 'error',
      OTHER: 'neutral',
    };
    return this.topic().category ? colorMap[this.topic().category!] : 'neutral';
  });

  protected readonly categoryLabel = computed(() => {
    return this.topic().category
      ? this.i18n.t(`categories.${this.topic().category!}`)
      : this.i18n.t('categories.OTHER');
  });

  constructor() {
    onDestroy(() => {
      if (this.timeoutId()) clearTimeout(this.timeoutId()!);
    });
  }
}
