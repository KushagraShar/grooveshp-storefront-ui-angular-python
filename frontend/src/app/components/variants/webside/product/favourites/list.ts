import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { ContextNode } from '@core/context';
import { setup } from '@core/lifecycle';
import { orDefault } from '@ui/core/theme';
import type { ProductFavourite } from '@shared/openapi/types.gen';
import { WebsideAccountAreaProductCard } from '@app/components/variants/webside/account-area/product/card';
import { useItemListTracking } from '@app/composables/use-item-list-tracking';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './list.i18n';

@Component({
  selector: 'app-webside-product-favourites-list',
  imports: [WebsideAccountAreaProductCard],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './list.html',
})
export class WebsideProductFavouritesList {
  readonly displayTotal = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly favourites = input.required<ProductFavourite[] | null>();
  readonly favouritesTotal = input<number, number | undefined>(0, { transform: orDefault<number>(0) });

  /** How many favourites earlier pages hold. */
  readonly offset = input.required<number>();

  readonly refreshFavourites = output<void>();

  private readonly listElement = viewChild('listElementRef', { read: ElementRef<HTMLElement> });

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Product/Favourites/List', MESSAGES);
    useItemListTracking(
      () => 'favourites',
      () => 'Favourites',
      () => this.favourites()?.map((row) => row.product) ?? [],
      () => this.offset(),
      this.listElement,
    );
    return { t };
  });
}
