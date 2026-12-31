import { booleanAttribute, Component, computed, input, output, signal } from '@angular/core';
import { onDestroy } from '@core/lifecycle';
import { UiSwitch } from '@ui/switch/switch';
import type { SubscriptionTopic } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './subscription-topic-card.i18n';

/**
 * One topic as a row of its category's card: its name and description,
 * and the switch that subscribes or unsubscribes at once.
 */
@Component({
  selector: 'app-account-subscriptions-subscription-topic-card',
  imports: [UiSwitch],
  host: { 'data-host': '' },
  templateUrl: './subscription-topic-card.html',
})
export class AccountSubscriptionsSubscriptionTopicCard {
  readonly topic = input.required<SubscriptionTopic>();
  readonly isSubscribed = input.required<boolean>();
  readonly loading = input(false, { transform: booleanAttribute });

  readonly subscribe = output<void>();
  readonly unsubscribe = output<void>();

  protected readonly i18n = useStoreI18n('components/Account/subscriptions/SubscriptionTopicCard', MESSAGES);
  private readonly localLoading = signal(false);
  private readonly timeoutId = signal<ReturnType<typeof setTimeout> | null>(null);
  protected readonly isToggling = computed(() => this.loading() || this.localLoading());
  protected readonly name = computed(() => this.topic().translations[this.i18n.locale()]?.name || this.topic().slug);
  protected readonly description = computed(() => this.topic().translations[this.i18n.locale()]?.description);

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

  constructor() {
    onDestroy(() => {
      if (this.timeoutId()) clearTimeout(this.timeoutId()!);
    });
  }
}
