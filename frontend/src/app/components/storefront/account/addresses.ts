import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiPagination } from '@ui/pagination/pagination';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountPageHeader } from '@app/components/account/page-header';
import { AddressCard } from '@app/components/address/card';
import { useAccountAddresses } from '@app/composables/use-account-addresses';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { pageOfQuery } from '@app/utils/page-link';
import { MESSAGES } from './addresses.i18n';

const PAGE_SIZE = 50;

/**
 * The shopper's saved addresses as cards, the default first — the order
 * checkout offers them in (`useCheckoutForm`). A new address and an edit
 * open the address form's own pages.
 */
@Component({
  selector: 'app-storefront-account-addresses',
  imports: [AccountLoadError, AccountPageHeader, AddressCard, UiAttrs, UiButton, UiPagination, UiSkeleton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './addresses.html',
})
export class StorefrontAccountAddresses {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;
  protected readonly PAGE_SIZE = PAGE_SIZE;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Storefront/Account/Addresses', MESSAGES);
    useHead({ title: () => t('title') });
    const route = useRoute();
    const localePath = useLocalePath();
    const page = computed(() => pageOfQuery(route.query));
    const {
      data: addresses,
      status,
      refresh,
    } = await useAccountAddresses({
      pageSize: PAGE_SIZE,
      ordering: '-isMain,-createdAt',
    });
    const pageLink = (target: number) => ({ query: { ...route.query, page: target > 1 ? target : undefined } });
    return { t, route, localePath, page, addresses, status, refresh, pageLink };
  });
}
