import { Component, computed, input } from '@angular/core';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { addressLine } from '@app/utils/street-number';
import { MESSAGES } from './review-summary.i18n';

// The checkout's shipping-method labels (the same copy the delivery step
// shows), keyed by the method the form holds.
const METHOD_LABEL_KEYS: Record<string, string> = {
  home_delivery: 'shipping.method.home_delivery.label',
  box_now_locker: 'shipping.method.boxnow.label',
  acs_smartpoint: 'shipping.method.acs_smartpoint.label',
};

/**
 * What steps 1 and 2 chose, read back before the shopper pays: how to
 * reach them, where the order goes and which document they get. It only
 * reads `formState`; changing any of it is the stepper's job.
 */
@Component({
  selector: 'app-checkout-review-summary',
  host: { 'data-host': '' },
  templateUrl: './review-summary.html',
})
export class CheckoutReviewSummary {
  readonly formState = input.required<CheckoutFormState>();

  protected readonly i18n = useStoreI18n('components/Checkout/ReviewSummary', MESSAGES);

  private readonly join = (parts: unknown[], separator: string) =>
    parts.filter((part) => typeof part === 'string' && part.trim()).join(separator);

  protected readonly contact = computed(
    () => [this.formState().email, this.formState().phone].filter(Boolean) as string[],
  );

  protected readonly deliveryTitle = computed(() => {
    const key = METHOD_LABEL_KEYS[this.formState().shippingMethod];
    return key ? this.i18n.t(key) : '';
  });

  // Where it goes: the picked locker, or the street address for a courier.
  protected readonly deliveryDetail = computed(() => {
    const { shippingMethod, boxnowLocker, acsStation } = this.formState();
    if (shippingMethod === 'box_now_locker') {
      return this.join([boxnowLocker?.name, boxnowLocker?.addressLine1], ' · ');
    }
    if (shippingMethod === 'acs_smartpoint') {
      return this.join([acsStation?.name, acsStation?.addressLine1], ' · ');
    }
    return addressLine(this.formState());
  });

  protected readonly isInvoice = computed(() => this.formState().documentType === 'INVOICE');

  protected readonly documentLine = computed(() =>
    this.isInvoice()
      ? this.join(
          [
            this.formState().billingCompanyName,
            this.formState().billingVatId ? this.i18n.t('vat_id', { id: this.formState().billingVatId }) : '',
          ],
          ' · ',
        )
      : this.join([this.formState().firstName, this.formState().lastName], ' '),
  );
}
