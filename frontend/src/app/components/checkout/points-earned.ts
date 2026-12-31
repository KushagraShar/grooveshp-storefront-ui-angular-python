import { Component } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useCartPointsEarned } from '@app/composables/use-cart-points-earned';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './points-earned.i18n';

/**
 * The points the order will earn, as a line under the summary's total
 * (cart and checkout). Fetches each distinct product's points in
 * parallel and totals them by quantity. Renders nothing for a guest, on
 * a failed load, or when the store's program is off.
 */
@Component({
  selector: 'app-checkout-points-earned',
  imports: [UiIcon, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './points-earned.html',
})
export class CheckoutPointsEarned {
  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/Checkout/PointsEarned', MESSAGES);
  protected readonly cartPointsEarned = useCartPointsEarned();
}
