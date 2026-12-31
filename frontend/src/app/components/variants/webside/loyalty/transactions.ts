import { Component, computed, signal } from '@angular/core';
import { watch } from '@core/reactivity';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { UiPagination } from '@ui/pagination/pagination';
import { UiSelect } from '@ui/select/select';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { UiTable } from '@ui/table/table';
import type { TableColumn } from '@ui/table/table';
import type { PointsTransaction } from '@shared/openapi/types.gen';
import { ShopTime } from '@app/components/shop-time';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './transactions.i18n';

@Component({
  selector: 'app-webside-loyalty-transactions',
  imports: [
    ShopTime,
    UiBadge,
    UiButton,
    UiFormField,
    UiIcon,
    UiInput,
    UiPagination,
    UiSelect,
    UiSkeleton,
    UiSlot,
    UiTable,
  ],
  host: { 'data-host': '' },
  templateUrl: './transactions.html',
})
export class WebsideLoyaltyTransactions {
  protected readonly i18n = useStoreI18n('components/variants/webside/Loyalty/Transactions', MESSAGES);

  // Filter state
  protected readonly selectedType = signal<string>('all');

  protected readonly dateFrom = signal<string>('');
  protected readonly dateTo = signal<string>('');
  protected readonly currentPage = signal(1);

  // Build params for API call
  private readonly transactionParams = computed(() => {
    const params: {
      page?: number;
      transactionType?: string;
      dateFrom?: string;
      dateTo?: string;
    } = {
      page: this.currentPage(),
    };

    if (this.selectedType() !== 'all') {
      params.transactionType = this.selectedType();
    }
    if (this.dateFrom()) {
      params.dateFrom = this.dateFrom();
    }
    if (this.dateTo()) {
      params.dateTo = this.dateTo();
    }

    return params;
  });

  // Fetch transactions - as a signal, so a change of page or filter reads them again
  protected readonly values = useLoyalty().fetchTransactions(this.transactionParams);

  // Computed for loading state (compatible with template)
  protected readonly loading = computed(() => this.values.status() === 'pending');

  protected readonly handleRetry = () => {
    this.values.refresh();
  };

  // Fetch transactions with filters
  protected readonly transactionTypeOptions = computed(() => [
    { label: this.i18n.t('filter.all_types'), value: 'all' },
    { label: this.i18n.t('filter.earn'), value: 'EARN' },
    { label: this.i18n.t('filter.redeem'), value: 'REDEEM' },
    { label: this.i18n.t('filter.expire'), value: 'EXPIRE' },
    { label: this.i18n.t('filter.adjust'), value: 'ADJUST' },
    { label: this.i18n.t('filter.bonus'), value: 'BONUS' },
  ]);

  // Format points with sign
  protected readonly formatPoints = (points: number) => {
    return points > 0 ? `+${points}` : points.toString();
  };

  // Get transaction type label
  protected readonly getTransactionTypeLabel = (type: string) => {
    const typeMap: Record<string, string> = {
      EARN: this.i18n.t('type.earn'),
      REDEEM: this.i18n.t('type.redeem'),
      EXPIRE: this.i18n.t('type.expire'),
      ADJUST: this.i18n.t('type.adjust'),
      BONUS: this.i18n.t('type.bonus'),
    };
    return typeMap[type] || type;
  };

  // Drawn by the cells of the template
  protected readonly columns: TableColumn<PointsTransaction>[] = [
    { accessorKey: 'points', header: this.i18n.t('table.points') },
    { accessorKey: 'transactionType', header: this.i18n.t('table.type') },
    { accessorKey: 'description', header: this.i18n.t('table.description') },
    { accessorKey: 'createdAt', header: this.i18n.t('table.date') },
  ];

  // Pagination
  protected readonly totalPages = computed(() => {
    return this.values.data()?.totalPages ?? 1;
  });

  constructor() {
    // Reset to page 1 when filters change
    watch([this.selectedType, this.dateFrom, this.dateTo], () => {
      this.currentPage.set(1);
    });
  }
}
