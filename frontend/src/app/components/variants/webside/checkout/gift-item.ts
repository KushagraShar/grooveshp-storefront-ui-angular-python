import { Component, computed, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiIcon } from '@ui/icon/icon';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './gift-item.i18n';

/**
 * One earned free-gift entitlement, rendered as a real mini product
 * row — thumbnail, product name and a "Δωρεάν" badge — instead of
 * the promotion's internal name, so the shopper understands a
 * PRODUCT is being added to their order at no cost. The promotion
 * name is the caption (the "why").
 */
@Component({
  selector: 'app-webside-checkout-gift-item',
  imports: [ImgWithFallback, UiBadge, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './gift-item.html',
})
export class WebsideCheckoutGiftItem {
  readonly gift = input.required<{
    promotionId?: number;
    name?: string;
    productId?: number;
    productName?: string;
    productImagePath?: string;
    quantity?: number;
  }>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Checkout/GiftItem', MESSAGES);

  protected readonly productLabel = computed(() => this.gift().productName || this.gift().name || '');
}
