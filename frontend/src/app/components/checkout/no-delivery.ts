import { Component } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { useContactMethods } from '@app/composables/use-contact-methods';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './no-delivery.i18n';
import { CheckoutNotice } from './notice';

/**
 * Shown on the checkout page when the store has no shippable countries
 * (`useCheckoutForm`'s `deliveryUnavailable`): for instance when its only
 * courier has no credentials yet. Replaces the step form so the shopper
 * never faces an empty country picker, and surfaces the store's contact
 * details (`useContactMethods`) alongside links to the contact page and
 * back to the cart. Shared across every design.
 */
@Component({
  selector: 'app-checkout-no-delivery',
  imports: [CheckoutNotice, UiButton, UiIcon, UiLink],
  host: { 'data-host': '' },
  templateUrl: './no-delivery.html',
})
export class CheckoutNoDelivery {
  protected readonly i18n = useStoreI18n('components/Checkout/NoDelivery', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly contactMethods = useContactMethods();
}
