import { booleanAttribute, Component, computed, input } from '@angular/core';
import type { OrderStatus } from '@shared/openapi/types.gen';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ORDER_FLOW, orderStepsReached } from '@app/utils/order-status';
import { MESSAGES } from './progress.i18n';

/**
 * How far an order has come, as the boards draw it: one segment per step
 * of `ORDER_FLOW`, filled up to the status reached. With `labels`, each
 * step is named under its segment (the order page) — on a phone, where
 * five Greek step names do not fit under five segments, only the step
 * reached is named, under the strip; without, it is the compact strip of
 * the overview's latest-order card.
 *
 * Nothing renders for an order that has left the path (canceled,
 * returned, refunded): a strip stuck part-way would read as "still
 * coming".
 */
@Component({
  selector: 'app-order-progress',
  host: { 'data-host': '' },
  templateUrl: './progress.html',
})
export class OrderProgress {
  readonly status = input<OrderStatus>();
  readonly labels = input(false, { transform: booleanAttribute });

  protected readonly ORDER_FLOW = ORDER_FLOW;

  protected readonly i18n = useStoreI18n('components/Order/Progress', MESSAGES);
  protected readonly reached = computed(() => orderStepsReached(this.status()));
  protected readonly current = computed(() => ORDER_FLOW[this.reached() - 1]);
}
