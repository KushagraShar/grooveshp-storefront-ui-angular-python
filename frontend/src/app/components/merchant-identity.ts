import { Component, computed, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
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
 * One line, as the footer's fine print draws it: name and seat, then
 * the register numbers. The store's phone and email are the footer's
 * own contact row, where they are links a shopper taps.
 *
 * Renders nothing at all for a store that has published none of it. A
 * line of empty separators is not more compliant than silence, and it
 * reads as a broken page to every shopper.
 */
@Component({
  selector: 'app-merchant-identity',
  imports: [UiIcon],
  host: { 'data-host': '' },
  templateUrl: './merchant-identity.html',
})
export class MerchantIdentity {
  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/MerchantIdentity', MESSAGES);
  protected readonly merchantIdentity = useMerchantIdentity();

  protected readonly parts = computed(() =>
    [
      this.merchantIdentity.displayName(),
      this.merchantIdentity.registeredSeat(),
      this.merchantIdentity.identity()?.registrationNumber
        ? `${this.i18n.t('gemi')} ${this.merchantIdentity.identity()!.registrationNumber}`
        : '',
      this.merchantIdentity.identity()?.vatId
        ? `${this.i18n.t('vat_id')} ${this.merchantIdentity.identity()!.vatId}`
        : '',
    ].filter(Boolean),
  );
}
