import { Component, computed, input, output } from '@angular/core';
import { useApp } from '@core/app-context';
import { UiButton } from '@ui/button/button';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { WithdrawalDetails, WithdrawalOffer, WithdrawalSubject } from '@app/composables/use-withdrawal';
import { MESSAGES } from './confirm.i18n';

/**
 * Step two: the statement as it will be sent, and the button that sends it.
 * The button's words are the law's (art. 11a(3) of Directive 2011/83/EU), so
 * they are the platform's locked text.
 */
@Component({
  selector: 'app-withdrawal-confirm',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './confirm.html',
})
export class WithdrawalConfirm {
  readonly subject = input.required<WithdrawalSubject>();
  readonly offer = input.required<WithdrawalOffer>();

  /** Where the acknowledgement of receipt will be sent; `null` when only Django knows (a gift card bought signed in). */
  readonly email = input.required<string | null>();

  readonly details = input.required<WithdrawalDetails>();
  readonly pending = input.required<boolean>();

  readonly confirm = output<void>();
  readonly back = output<void>();

  protected readonly i18n = useStoreI18n('components/Withdrawal/Confirm', MESSAGES);
  protected readonly nuxtApp = useApp();
  protected readonly refund = computed(() => {
    const offer = this.offer();
    return 'refundAmount' in offer ? offer.refundAmount : null;
  });
}
