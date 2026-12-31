import { Component, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { useMerchantIdentity } from '@app/composables/use-merchant-identity';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './merchant-identity.i18n';

/**
 * The seller's identity, published where the law requires it to be.
 *
 * N. 4919/2022 art. 22 §4 wants the legal form, company name, registered
 * seat and (where it applies) liquidation status "σε εμφανές σημείο" —
 * a prominent place. The footer is that place: it is on every page,
 * which is also what makes it satisfy the e-Commerce Directive's
 * "permanently accessible" test (art. 5(1)), and art. 22 §3 puts the
 * GEMI number on the e-shop.
 *
 * Renders nothing at all for a store that has published none of it. A
 * heading over empty rows is not more compliant than silence, and it
 * reads as a broken page to every shopper.
 */
@Component({
  selector: 'app-webside-merchant-identity',
  host: { 'data-host': '' },
  templateUrl: './merchant-identity.html',
})
export class WebsideMerchantIdentity {
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/MerchantIdentity', MESSAGES);
  protected readonly merchantIdentity = useMerchantIdentity();
}
