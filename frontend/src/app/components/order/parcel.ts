import { booleanAttribute, Component, input } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiTimeline } from '@ui/timeline/timeline';
import { ShopTime } from '@app/components/shop-time';
import type { OrderParcel as OrderParcelType } from '@app/composables/use-order-parcel';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './parcel.i18n';

/**
 * The parcel of an order (`useOrderParcel`): the courier, how far it is, its
 * number, where it is collected, the courier's page and the label. One
 * component for every design; the page draws the frame around it.
 *
 * A page whose own timeline tells the scans and the estimated delivery leaves
 * `withTimeline` and `estimate` out. The label is for the order's page in the
 * account: Django refuses it to a guest, whose page is the confirmation.
 */
@Component({
  selector: 'app-order-parcel',
  imports: [ShopTime, UiBadge, UiButton, UiSlot, UiTimeline],
  host: { 'data-host': '' },
  templateUrl: './parcel.html',
})
export class OrderParcel {
  readonly parcel = input.required<OrderParcelType>();

  /** The date Django promised, while the order is still coming. */
  readonly estimate = input<string | null>();

  /** The courier's scans, and when the last one came, are told here. */
  readonly withTimeline = input(false, { transform: booleanAttribute });

  /** The courier's label can be downloaded here. */
  readonly withLabel = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Order/Parcel', MESSAGES);
}
