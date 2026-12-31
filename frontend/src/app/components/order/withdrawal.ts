import { Component, computed, input, signal } from '@angular/core';
import { useComponentI18n } from '@core/i18n';
import { setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiModal } from '@ui/modal/modal';
import type {
  OrderDetail,
  OrderWithdrawalEligibility,
  OrderWithdrawal as OrderWithdrawalType,
} from '@shared/openapi/types.gen';
import { ApiErrorAlert } from '@app/components/api-error-alert';
import { ShopTime } from '@app/components/shop-time';
import { WithdrawalFlow } from '@app/components/withdrawal/flow';
import { useLazyApi } from '@app/composables/use-api';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { describeApiError } from '@app/utils/api-error';
import { DIALOG_UI } from '@app/utils/dialog';
import { MESSAGES } from './withdrawal.i18n';

/**
 * The withdrawal function on an account's order page (art. 11a of Directive
 * 2011/83/EU): the entry button while something on the order can still be
 * withdrawn from, which opens the flow in a dialog, and the statements
 * already sent. Django answers 404 where nothing is open, so an order with
 * no statement then draws nothing; any other failed read says so, since
 * the button may not be missing for a reason the shopper cannot see.
 *
 * One component for every design.
 */
@Component({
  selector: 'app-order-withdrawal',
  imports: [ApiErrorAlert, ShopTime, UiBadge, UiButton, UiModal, UiSlot, WithdrawalFlow],
  host: { 'data-host': '' },
  templateUrl: './withdrawal.html',
})
export class OrderWithdrawal {
  readonly order = input.required<OrderDetail>();

  protected readonly DIALOG_UI = DIALOG_UI;

  protected readonly i18n = useComponentI18n(MESSAGES);

  protected readonly vm = setup(() => {
    const { t, locale } = useStoreI18n('components/Order/Withdrawal', MESSAGES);
    // The shopper's own, below the fold: read in the browser. A status change
    // (a cancellation on this page) changes what is open.
    const options = { server: false, watch: [() => this.order().status] };
    const eligibilityRead = useLazyApi<OrderWithdrawalEligibility>(
      `/api/orders/${this.order().id}/withdrawal-eligibility`,
      { ...options, key: `order-withdrawal-eligibility:${this.order().id}` },
    );
    const statementsRead = useLazyApi<OrderWithdrawalType[]>(`/api/orders/${this.order().id}/withdrawals`, {
      ...options,
      key: `order-withdrawals:${this.order().id}`,
    });
    const eligibility = computed(() => eligibilityRead.data());
    const statements = computed(() => statementsRead.data() ?? []);
    const failure = computed(
      () =>
        [eligibilityRead.error(), statementsRead.error()]
          .filter((cause) => !!cause)
          .map((cause) => describeApiError(cause))
          .find((described) => described.status !== 404) ?? null,
    );
    function refresh() {
      eligibilityRead.refresh();
      statementsRead.refresh();
    }
    const open = signal(false);
    /** A statement is being sent: the dialog stays until it has an answer. */
    const busy = signal(false);
    // Read again once the dialog closes: what was just withdrawn is no longer
    // open and is now listed.
    watch(open, (value) => {
      if (!value) refresh();
    });
    return { t, locale, eligibility, statements, failure, refresh, open, busy };
  });
}
