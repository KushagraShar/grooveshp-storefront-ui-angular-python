import { Component, computed, signal } from '@angular/core';
import type { CalendarDate } from '@internationalized/date';
import { countTo } from '@core/collections';
import { useId } from '@core/id';
import { watch } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInputDate } from '@ui/input-date/input-date';
import { UiPagination } from '@ui/pagination/pagination';
import { UiSelect } from '@ui/select/select';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiTable } from '@ui/table/table';
import type { TableColumn } from '@ui/table/table';
import type { PointsTransaction } from '@shared/openapi/types.gen';
import { zTransactionTypeEnum } from '@shared/openapi/zod.gen';
import { AccountLoadError } from '@app/components/account/load-error';
import { ShopTime } from '@app/components/shop-time';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { LoyaltyTransactionsParams } from '@app/utils/loyalty';
import { MESSAGES } from './transactions.i18n';

const TYPE_COLORS = {
  EARN: 'success',
  REDEEM: 'neutral',
  BONUS: 'info',
  EXPIRE: 'warning',
  ADJUST: 'neutral',
} as const;

const HIDDEN_ON_PHONE = { class: { th: 'max-sm:hidden', td: 'max-sm:hidden' } };

/**
 * The account's points ledger, as the board draws it: a History card
 * whose rows are date, description, a soft badge for the transaction's
 * type and the signed points. On a phone the date moves under the
 * description and the type badge drops out.
 *
 * The date range is picked with `ui-input-date` in the page's locale (a
 * native date input follows the browser's instead) and sent as the
 * ISO days the API filters on.
 *
 * The types the filter offers are the API's own enum
 * (`zTransactionTypeEnum`), so one Django adds later is filterable at
 * once, labelled by its raw code until it is translated.
 */
@Component({
  selector: 'app-loyalty-transactions',
  imports: [
    AccountLoadError,
    ShopTime,
    UiBadge,
    UiFormField,
    UiInputDate,
    UiPagination,
    UiSelect,
    UiSkeleton,
    UiSlot,
    UiTable,
  ],
  host: { 'data-host': '' },
  templateUrl: './transactions.html',
})
export class LoyaltyTransactions {
  protected readonly countTo = countTo;

  protected readonly i18n = useStoreI18n('components/Loyalty/Transactions', MESSAGES);

  protected readonly headingId = useId();

  // Filter state
  protected readonly selectedType = signal<string>('all');

  protected readonly dateFrom = signal<CalendarDate | null | undefined>(null);
  protected readonly dateTo = signal<CalendarDate | null | undefined>(null);
  protected readonly currentPage = signal(1);

  // Build params for API call
  private readonly transactionParams = computed(() => {
    const params: LoyaltyTransactionsParams = {
      page: this.currentPage(),
    };

    if (this.selectedType() !== 'all') {
      params.transactionType = this.selectedType();
    }
    // A CalendarDate's toString() is the ISO day, 'YYYY-MM-DD'.
    if (this.dateFrom()) {
      params.dateFrom = this.dateFrom()!.toString();
    }
    if (this.dateTo()) {
      params.dateTo = this.dateTo()!.toString();
    }

    return params;
  });

  // Fetch transactions - pass the computed signal so the read re-fetches when it changes
  protected readonly values = useLoyalty().fetchTransactions(this.transactionParams);

  protected readonly loading = computed(() => this.values.status() === 'pending');

  protected readonly typeLabel = (type: string) =>
    type in TYPE_COLORS ? this.i18n.t(`type.${type.toLowerCase()}`) : type;

  protected readonly typeColor = (type: string) => TYPE_COLORS[type as keyof typeof TYPE_COLORS] ?? 'neutral';

  protected readonly typeOptions = computed(() => [
    { label: this.i18n.t('all_types'), value: 'all' },
    ...zTransactionTypeEnum.options.map((type) => ({ label: this.typeLabel(type), value: type })),
  ]);

  protected readonly columns = computed<TableColumn<PointsTransaction>[]>(() => [
    { accessorKey: 'createdAt', header: this.i18n.t('table.date'), meta: HIDDEN_ON_PHONE },
    { accessorKey: 'description', header: this.i18n.t('table.description') },
    { accessorKey: 'transactionType', header: this.i18n.t('table.type'), meta: HIDDEN_ON_PHONE },
    {
      accessorKey: 'points',
      header: this.i18n.t('table.points'),
      meta: { class: { th: 'text-right', td: 'text-right' } },
    },
  ]);

  protected readonly totalPages = computed(() => this.values.data()?.totalPages ?? 1);

  constructor() {
    // Reset to page 1 when filters change
    watch([this.selectedType, this.dateFrom, this.dateTo], () => {
      this.currentPage.set(1);
    });
  }
}
