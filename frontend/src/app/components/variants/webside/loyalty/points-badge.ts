import { Component, computed, input } from '@angular/core';
import { setup } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { UiBadge } from '@ui/badge/badge';
import { UiIcon } from '@ui/icon/icon';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './points-badge.i18n';

/**
 * Loyalty Points Badge Component
 *
 * Displays potential loyalty points a user can earn by purchasing a product.
 * Shows tier bonus indicator when applicable.
 * Renders nothing when not authenticated, loading, on error, or when loyalty is disabled (silent failure).
 */
@Component({
  selector: 'app-webside-loyalty-points-badge',
  imports: [UiBadge, UiIcon, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './points-badge.html',
})
export class WebsideLoyaltyPointsBadge {
  readonly productId = input.required<number>();

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/Loyalty/PointsBadge', MESSAGES);
    const { loggedIn } = useUserSession();
    const loyalty = useLoyalty();
    // Django refuses the points of a store without loyalty.
    const loyaltyEnabled = useStoreFeature('loyalty');
    const shouldFetch = computed(() => loggedIn() && loyaltyEnabled());
    const { data: productPoints, status } = loyalty.fetchProductPoints(this.productId(), shouldFetch);
    const loading = computed(() => status() === 'pending');
    const shouldShow = computed(() => shouldFetch() && productPoints() != null);
    return { t, shouldFetch, productPoints, loading, shouldShow };
  });
}
