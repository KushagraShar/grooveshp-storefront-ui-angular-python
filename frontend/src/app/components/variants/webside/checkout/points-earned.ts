import { Component } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useCartPointsEarned } from '@app/composables/use-cart-points-earned';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './points-earned.i18n';

/**
 * Checkout Points Earned Component
 *
 * Displays the total loyalty points the user will earn from the current cart purchase.
 * Fetches product points for each unique cart item in parallel and computes the total.
 * Renders nothing when not authenticated, loading failed, or loyalty is disabled.
 */
@Component({
  selector: 'app-webside-checkout-points-earned',
  imports: [UiBadge, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './points-earned.html',
})
export class WebsideCheckoutPointsEarned {
  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/variants/webside/Checkout/PointsEarned', MESSAGES);
  protected readonly cartPointsEarned = useCartPointsEarned();
}
