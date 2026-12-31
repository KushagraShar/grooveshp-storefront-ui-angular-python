import { Component, computed, input } from '@angular/core';
import { useApp } from '@core/app-context';
import { UiAlert } from '@ui/alert/alert';
import { zGiftCardWithdrawalStatusEnum } from '@shared/openapi/zod.gen';
import { ShopTime } from '@app/components/shop-time';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { WithdrawalStatement as WithdrawalStatementType } from '@app/composables/use-withdrawal';
import { MESSAGES } from './statement.i18n';

/**
 * The statement as Django recorded it: what was withdrawn, when, and where
 * its acknowledgement was emailed. A gift card's says that the card is blocked
 * and what will be refunded or, sent again after staff closed it, how it ended.
 */
@Component({
  selector: 'app-withdrawal-statement',
  imports: [ShopTime, UiAlert],
  host: { 'data-host': '' },
  templateUrl: './statement.html',
})
export class WithdrawalStatement {
  readonly statement = input.required<WithdrawalStatementType>();

  protected readonly zGiftCardWithdrawalStatusEnum = zGiftCardWithdrawalStatusEnum;

  protected readonly i18n = useStoreI18n('components/Withdrawal/Statement', MESSAGES);
  protected readonly nuxtApp = useApp();
  protected readonly lines = computed(() => {
    const statement = this.statement();
    return 'lines' in statement ? statement.lines : [];
  });
  protected readonly giftCard = computed(() => {
    const statement = this.statement();
    return 'refundAmount' in statement ? statement : null;
  });
}
