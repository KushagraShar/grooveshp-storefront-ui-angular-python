import { Component, computed, input, signal } from '@angular/core';
import { countTo } from '@core/collections';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import type { ProductFavourite } from '@shared/openapi/types.gen';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsideAccountAreaPaginationPageNumber } from '@app/components/variants/webside/account-area/pagination/page-number';
import { WebsideEmptyState } from '@app/components/variants/webside/empty/state';
import { WebsideError } from '@app/components/variants/webside/error';
import { WebsideOrdering } from '@app/components/variants/webside/ordering';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { WebsideProductFavouritesList } from '@app/components/variants/webside/product/favourites/list';
import { WebsideUserAccountFavouritesNavbar } from '@app/components/variants/webside/user/account/favourites/navbar';
import { useFavouriteProductsPage } from '@app/composables/use-favourite-products-page';
import { useOrdering } from '@app/composables/use-ordering';
import { usePagination } from '@app/composables/use-pagination';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { EntityOrdering } from '@app/types/ordering';
import { MESSAGES } from './favourite-products.i18n';

@Component({
  selector: 'app-webside-storefront-account-favourite-products',
  imports: [
    UiButton,
    UiIcon,
    UiSkeleton,
    UiSlot,
    WebsideAccountAreaPageWrapper,
    WebsideAccountAreaPaginationPageNumber,
    WebsideEmptyState,
    WebsideError,
    WebsideOrdering,
    WebsidePageTitle,
    WebsideProductFavouritesList,
    WebsideUserAccountFavouritesNavbar,
  ],
  host: { 'data-host': '' },
  templateUrl: './favourite-products.html',
})
export class WebsideStorefrontAccountFavouriteProducts {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly String = String;
  protected readonly countTo = countTo;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Account/FavouriteProducts', MESSAGES);
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    const route = useRoute();
    const localePath = useLocalePath();
    const pageSize = signal(8);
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
      favourites,
      status,
      error,
      page,
      onRemoved: refreshFavourites,
    } = await useFavouriteProductsPage({
      pageSize: pageSize(),
      ordering: () => String(ordering()),
    });
    const pagination = computed(() => {
      if (!favourites()?.count) return;
      return usePagination<ProductFavourite>(favourites()!);
    });
    const orderingOptions = computed(() => {
      return useOrdering<any>(entityOrdering());
    });
    return {
      t,
      localePath,
      pageSize,
      ordering,
      favourites,
      status,
      error,
      page,
      refreshFavourites,
      pagination,
      orderingOptions,
    };
  });
}
