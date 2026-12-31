import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { orDefault } from '@ui/core/theme';
import { UiLink } from '@ui/link/link';
import type { CheckoutLegalDocumentEnum } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWithdrawalInformation } from '@app/composables/use-withdrawal-information';
import type { PurchaseKind } from '@app/composables/use-withdrawal-information';
import { CheckoutLegalTextsChanged } from './legal-texts-changed';
import { MESSAGES } from './terms-notice.i18n';

/**
 * The terms notice above the button that places a paid order or buys a gift
 * card (`purchase`): states that doing so accepts the terms of use and points
 * to the privacy policy (information under art. 13 GDPR, not a term to
 * accept), each linked in a new tab so the cart and the filled-in form stay
 * where they are.
 * It also gives the withdrawal information a shopper gets before the
 * contract (art. 6(1)(h) and (i) of Directive 2011/83/EU: the period, who
 * pays the return, where the function is; for a gift card, what is refunded):
 * the locked global texts, the same in every design (`useWithdrawalInformation`).
 *
 * A legal text that changed while the shopper was completing the purchase
 * (`changed`: read again before it was sent, or refused by Django as no
 * longer in force) is linked above the notice, for the shopper to read
 * before trying again (`Checkout/LegalTextsChanged`).
 */
@Component({
  selector: 'app-checkout-terms-notice',
  imports: [CheckoutLegalTextsChanged, UiLink],
  host: { 'data-host': '' },
  template: `
    @if (vm(); as vm) {
      <div class="flex flex-col gap-3">
        <app-checkout-legal-texts-changed [purchase]="purchase()" [changed]="changed()!" />
        <p class="text-sm text-toned">
          {{ purchase() === 'gift_card' ? vm.t('before_gift_card') : vm.t('before')
          }}<ui-link
            [to]="vm.localePath('terms-of-use')"
            target="_blank"
            rootClass="font-medium text-accent underline"
            >{{ vm.t('terms') }}</ui-link
          >{{ vm.t('middle')
          }}<ui-link
            [to]="vm.localePath('privacy-policy')"
            target="_blank"
            rootClass="font-medium text-accent underline"
            >{{ vm.t('privacy') }}</ui-link
          >{{ vm.t('after') }} {{ vm.withdrawalInformation() }}
        </p>
      </div>
    }
  `,
})
export class CheckoutTermsNotice {
  /** What the button beside the notice buys. */
  readonly purchase = input.required<PurchaseKind>();

  /** The legal texts that changed since the shopper was shown them. */
  readonly changed = input<readonly CheckoutLegalDocumentEnum[], readonly CheckoutLegalDocumentEnum[] | undefined>([], {
    transform: orDefault<readonly CheckoutLegalDocumentEnum[]>([]),
  });

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Checkout/TermsNotice', MESSAGES);
    const localePath = useLocalePath();
    const withdrawalInformation = useWithdrawalInformation(() => this.purchase());
    return { t, localePath, withdrawalInformation };
  });
}
