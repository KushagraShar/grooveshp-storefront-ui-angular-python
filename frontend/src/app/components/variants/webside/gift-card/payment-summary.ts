import { Component, input } from '@angular/core';
import { useApp } from '@core/app-context';
import type { CheckoutLegalDocumentEnum } from '@shared/openapi/types.gen';
import { WebsideCheckoutTermsNotice } from '@app/components/variants/webside/checkout/terms-notice';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './payment-summary.i18n';

/**
 * What the gift card page's pay button buys, right above it in both of its
 * places (the form and the card payment): the total, who gets the card once
 * an address is typed, and the terms notice, for the buyer to have before
 * the contract (art. 8(2) and 6(1)(h) of Directive 2011/83/EU).
 */
@Component({
  selector: 'app-webside-gift-card-payment-summary',
  imports: [WebsideCheckoutTermsNotice],
  host: { 'data-host': '' },
  templateUrl: './payment-summary.html',
})
export class WebsideGiftCardPaymentSummary {
  readonly amount = input.required<number>();
  readonly recipientEmail = input.required<string>();

  /** The legal texts that changed since the buyer was shown them. */
  readonly changed = input<readonly CheckoutLegalDocumentEnum[]>();

  protected readonly i18n = useStoreI18n('components/variants/webside/GiftCard/PaymentSummary', MESSAGES);
  protected readonly nuxtApp = useApp();
}
