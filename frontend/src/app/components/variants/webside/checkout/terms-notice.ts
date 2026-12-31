import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { orDefault } from '@ui/core/theme';
import { UiLink } from '@ui/link/link';
import type { CheckoutLegalDocumentEnum } from '@shared/openapi/types.gen';
import { CheckoutLegalTextsChanged } from '@app/components/checkout/legal-texts-changed';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWithdrawalInformation } from '@app/composables/use-withdrawal-information';
import type { PurchaseKind } from '@app/composables/use-withdrawal-information';
import { MESSAGES } from './terms-notice.i18n';

/**
 * Webside's terms notice above the sidebar's order button and the gift card
 * page's pay button (`purchase`): states that doing so accepts the terms of
 * use and points to the privacy policy, each linked in a new tab so the cart
 * and the filled-in form stay where they are.
 * It also says where the withdrawal function is, part of the information
 * a shopper gets before the contract (art. 6(1)(h) of Directive
 * 2011/83/EU): the locked global text, the same in every design.
 *
 * A legal text that changed while the shopper was completing the purchase
 * (`changed`: read again before it was sent, or refused by Django as no
 * longer in force) is linked above the notice, for the shopper to read
 * before trying again (`Checkout/LegalTextsChanged`).
 */
@Component({
  selector: 'app-webside-checkout-terms-notice',
  imports: [CheckoutLegalTextsChanged, UiLink],
  host: { 'data-host': '' },
  template: `
    @if (vm(); as vm) {
      <div class="flex flex-col gap-3">
        <app-checkout-legal-texts-changed [purchase]="purchase()" [changed]="changed()!" />
        <p class="text-sm text-muted">
          {{ purchase() === 'gift_card' ? vm.t('before_gift_card') : vm.t('before')
          }}<ui-link
            [to]="vm.localePath('terms-of-use')"
            target="_blank"
            rootClass="font-medium text-primary underline"
            >{{ vm.t('terms') }}</ui-link
          >{{ vm.t('middle')
          }}<ui-link
            [to]="vm.localePath('privacy-policy')"
            target="_blank"
            rootClass="font-medium text-primary underline"
            >{{ vm.t('privacy') }}</ui-link
          >{{ vm.t('after') }} {{ vm.withdrawalInformation() }}
        </p>
      </div>
    }
  `,
})
export class WebsideCheckoutTermsNotice {
  /** What the button beside the notice buys. */
  readonly purchase = input.required<PurchaseKind>();

  /** The legal texts that changed since the shopper was shown them. */
  readonly changed = input<readonly CheckoutLegalDocumentEnum[], readonly CheckoutLegalDocumentEnum[] | undefined>([], {
    transform: orDefault<readonly CheckoutLegalDocumentEnum[]>([]),
  });

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Checkout/TermsNotice', MESSAGES);
    const localePath = useLocalePath();
    const withdrawalInformation = useWithdrawalInformation(() => this.purchase());
    return { t, localePath, withdrawalInformation };
  });
}
