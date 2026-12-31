import { Component, ElementRef, input, viewChild } from '@angular/core';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiPagination } from '@ui/pagination/pagination';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { AccountFavouritesTabs } from '@app/components/account/favourites-tabs';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountPageHeader } from '@app/components/account/page-header';
import { ProductCard } from '@app/components/product/card';
import { useFavouriteProductsPage } from '@app/composables/use-favourite-products-page';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './favourite-products.i18n';

const PAGE_SIZE = 12;

/**
 * The products the shopper saved, as the same cards the shop lists them
 * with. Each one is a favourite by definition, so the hearts are primed
 * from this list itself — on the server as well as in the browser, so
 * the first client render matches the server's (the shop's lists prime
 * theirs after mount for the opposite reason: there, most products are
 * not favourites). Removing one reloads the list and the tab's count.
 */
@Component({
  selector: 'app-storefront-account-favourite-products',
  imports: [
    AccountFavouritesTabs,
    AccountLoadError,
    AccountPageHeader,
    ProductCard,
    UiAttrs,
    UiButton,
    UiPagination,
    UiSkeleton,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './favourite-products.html',
})
export class StorefrontAccountFavouriteProducts {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;
  protected readonly PAGE_SIZE = PAGE_SIZE;

  private readonly listElement = viewChild('listElementRef', { read: ElementRef<HTMLElement> });

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/Account/FavouriteProducts', MESSAGES);
    useHead({ title: () => t('title') });
    const route = useRoute();
    const localePath = useLocalePath();
    const { favourites, status, refresh, page, onRemoved } = await useFavouriteProductsPage({ pageSize: PAGE_SIZE });
    scope(() =>
      useItemListTracking(
        () => 'favourites',
        () => 'Favourites',
        () => favourites()?.results.map((row) => row.product) ?? [],
        () => (page() - 1) * PAGE_SIZE,
        this.listElement,
      ),
    );
    const pageLink = (target: number) => ({ query: { ...route.query, page: target > 1 ? target : undefined } });
    return { t, route, localePath, favourites, status, refresh, page, onRemoved, pageLink };
  });
}
