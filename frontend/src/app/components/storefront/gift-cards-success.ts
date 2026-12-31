import { Component, computed, input } from '@angular/core';
import { useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { useGiftCardPurchaseStatus } from '@app/composables/use-gift-card-purchase-status';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './gift-cards-success.i18n';

@Component({
  selector: 'app-storefront-gift-cards-success',
  imports: [PageBreadcrumb, UiButton, UiContainer, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './gift-cards-success.html',
})
export class StorefrontGiftCardsSuccess {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Storefront/GiftCardsSuccess', MESSAGES);
  protected readonly localePath = useLocalePath();

  protected readonly breadcrumb = computed(() => [
    { label: this.i18n.t('gift_cards'), to: '/gift-cards' },
    { label: this.i18n.t('title') },
  ]);

  private readonly giftCardPurchaseStatus = useGiftCardPurchaseStatus();

  // One state at a time: a tinted tile with its icon, the headline, what
  // it means, and the way on.
  protected readonly view = computed(() => {
    if (this.giftCardPurchaseStatus.status() === 'PAID') {
      return { key: 'paid', icon: 'i-lucide-check', tile: 'bg-(--ui-success-soft)', action: 'continue' };
    }
    if (
      this.giftCardPurchaseStatus.status() === 'FAILED' ||
      this.giftCardPurchaseStatus.status() === 'CANCELED' ||
      this.giftCardPurchaseStatus.status() === 'UNKNOWN'
    ) {
      return { key: 'failed', icon: 'i-lucide-x', tile: 'bg-(--ui-error-soft)', action: 'retry' };
    }
    if (this.giftCardPurchaseStatus.timedOut()) {
      return { key: 'processing', icon: 'i-lucide-clock', tile: 'bg-(--ui-warning-soft)', action: null };
    }
    return { key: 'pending', icon: 'i-lucide-refresh-cw', tile: 'bg-(--ui-secondary-soft)', action: null };
  });

  constructor() {
    useSeoMeta({
      title: () => this.i18n.t('title'),
    });
  }
}
