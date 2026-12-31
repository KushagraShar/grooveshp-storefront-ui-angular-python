import { Component, input } from '@angular/core';
import { useHead } from '@core/head';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { CheckoutNotice } from './notice';
import { MESSAGES } from './still-checking.i18n';

/**
 * What a shopper who ordered, and may have paid, is shown when the answer
 * about it did not come in time: that it is still being checked, never that
 * the payment failed or the order was not found, which nobody has said. «Check
 * again» loads `again` anew, and is not there with nothing to ask about. It names
 * the document too, over the title of the page it stands in for. Every design
 * draws it.
 */
@Component({
  selector: 'app-checkout-still-checking',
  imports: [CheckoutNotice, UiButton],
  host: { 'data-host': '' },
  templateUrl: './still-checking.html',
})
export class CheckoutStillChecking {
  /** The address that asks again. */
  readonly again = input<string>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Checkout/StillChecking', MESSAGES);

  constructor() {
    useHead({ title: () => this.i18n.t('title') });
  }
}
