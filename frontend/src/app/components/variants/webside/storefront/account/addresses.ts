import { Component, computed, input, signal } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccountAreaPaginationPageNumber } from '@app/components/variants/webside/account-area/pagination/page-number';
import { WebsideAddressAddNew } from '@app/components/variants/webside/address/add-new';
import { WebsideAddressList } from '@app/components/variants/webside/address/list';
import { WebsideError } from '@app/components/variants/webside/error';
import { WebsideOrdering } from '@app/components/variants/webside/ordering';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useAccountAddresses } from '@app/composables/use-account-addresses';
import { useOrdering } from '@app/composables/use-ordering';
import { usePagination } from '@app/composables/use-pagination';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { EntityOrdering } from '@app/types/ordering';
import { MESSAGES } from './addresses.i18n';

@Component({
  selector: 'app-webside-storefront-account-addresses',
  imports: [
    UiButton,
    UiCard,
    UiSkeleton,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAreaPaginationPageNumber,
    WebsideAddressAddNew,
    WebsideAddressList,
    WebsideError,
    WebsideOrdering,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './addresses.html',
})
export class WebsideStorefrontAccountAddresses {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly String = String;
  protected readonly countTo = countTo;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Account/Addresses', MESSAGES);
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    const route = useRoute();
    const localePath = useLocalePath();
    const ordering = computed(() => route.query.ordering || '-createdAt');
    const entityOrdering = signal<EntityOrdering<any>>([
      {
        value: 'createdAt',
        label: t('ordering.created_at'),
        options: ['ascending', 'descending'],
      },
      {
        value: 'updatedAt',
        label: t('ordering.updated_at'),
        options: ['ascending', 'descending'],
      },
    ]);
    const {
      data: addresses,
      status,
      error,
      refresh,
    } = await useAccountAddresses({
      pageSize: 8,
      ordering: () => String(ordering()),
    });
    const onAddressDelete = () => refresh();
    const pagination = computed(() => {
      if (!addresses()?.count) return;
      return usePagination(addresses()!);
    });
    const orderingOptions = computed(() => {
      return useOrdering<any>(entityOrdering());
    });
    return { t, localePath, ordering, addresses, status, error, onAddressDelete, pagination, orderingOptions };
  });
}
