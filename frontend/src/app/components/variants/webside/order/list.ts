import { Component, input, output } from '@angular/core';
import { orDefault } from '@ui/core/theme';
import type { Order } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { WebsideOrderCard } from './card';
import { MESSAGES } from './list.i18n';

@Component({
  selector: 'app-webside-order-list',
  imports: [WebsideOrderCard],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class WebsideOrderList {
  readonly orders = input.required<Order[] | null>();
  readonly ordersTotal = input<number, number | undefined>(0, { transform: orDefault<number>(0) });
  readonly displayTotal = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  readonly cancelled = output<number>();

  protected readonly i18n = useStoreI18n('components/variants/webside/Order/List', MESSAGES);
}
