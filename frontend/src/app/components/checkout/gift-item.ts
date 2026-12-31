import { Component, computed, input } from '@angular/core';
import { UiIcon } from '@ui/icon/icon';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './gift-item.i18n';

/**
 * One earned free gift as a row of the order summary's charges, as the
 * boards draw it: "Free {product}" with a gift icon and "Free" on the
 * right. The product, not the promotion's internal name, so the shopper
 * knows a product is coming at no cost; the offer it comes from is the
 * row's title.
 *
 * A `<div>` holding a `<dt>` and a `<dd>`: it sits in the summary's
 * description list.
 */
@Component({
  selector: 'app-checkout-gift-item',
  imports: [UiIcon],
  host: { 'data-host': '' },
  templateUrl: './gift-item.html',
})
export class CheckoutGiftItem {
  readonly gift = input.required<{
    promotionId?: number;
    name?: string;
    productId?: number;
    productName?: string;
    productImagePath?: string;
    quantity?: number;
  }>();

  protected readonly i18n = useStoreI18n('components/Checkout/GiftItem', MESSAGES);
  protected readonly product = computed(() => this.gift().productName || this.gift().name || '');
  protected readonly quantity = computed(() => this.gift().quantity ?? 1);
}
