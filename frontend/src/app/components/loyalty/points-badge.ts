import { Component, computed, input } from '@angular/core';
import { setup } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import { UiBadge } from '@ui/badge/badge';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './points-badge.i18n';

/**
 * "Earn N points" beside the product's price, for every shopper.
 *
 * A signed-in shopper sees the points Django works out for them, their
 * tier's multiplier included; anyone else sees the product's
 * `potentialPoints`, what an account at the base rate would earn. One
 * badge in both cases, so the line under the price does not change shape
 * when the session arrives after hydration — only the number can.
 *
 * Renders nothing on a store without the loyalty feature, and nothing
 * when there are no points to promise. `useLoyalty` asks for no points
 * on such a store; the signed-in shopper is this badge's own condition.
 */
@Component({
  selector: 'app-loyalty-points-badge',
  imports: [UiBadge],
  host: { 'data-host': '' },
  templateUrl: './points-badge.html',
})
export class LoyaltyPointsBadge {
  readonly productId = input.required<number>();

  /** The points of the base rate, shown until a signed-in shopper's own arrive. */
  readonly potentialPoints = input.required<number>();

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Loyalty/PointsBadge', MESSAGES);
    const { loggedIn } = useUserSession();
    const loyalty = useLoyalty();
    const enabled = useStoreFeature('loyalty');
    const { data: productPoints } = loyalty.fetchProductPoints(this.productId(), loggedIn);
    const points = computed(() => {
      if (!enabled()) return 0;
      if (loggedIn() && productPoints()) return productPoints()!.potentialPoints;
      return this.potentialPoints();
    });
    return { t, points };
  });
}
