import { Component, computed, input, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiIcon } from '@ui/icon/icon';
import type { PublicPromotion } from '@shared/openapi/types.gen';
import { usePromotionOffer } from '@app/composables/use-promotion-offer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './card.i18n';
import { WebsideOffersProductChip } from './product-chip';

// A card is one column of a three-up grid, so it shows a handful and
// counts the rest. The serializer already caps its preview at 12.
const ELIGIBLE_PREVIEW = 3;

/**
 * One offer on the `/offers` page.
 *
 * Built around the one thing a shopper does with an offer: claim it.
 * The benefit is the loudest element, the code is copyable in one tap
 * (no selecting a `<code>` by hand on a phone), and
 * the products or category it applies to are linked rather than
 * described — `eligibleProducts` and `eligibleCategories` are in the
 * payload precisely so the card can be concrete instead of a slogan.
 */
@Component({
  selector: 'app-webside-offers-card',
  imports: [UiBadge, UiButton, UiIcon, WebsideOffersProductChip],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class WebsideOffersCard {
  readonly offer = input.required<PublicPromotion>();
  readonly clipboardSupported = input.required<boolean>();

  readonly copied = output<string>();

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/variants/webside/Offers/Card', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly promotionOffer = usePromotionOffer();

  protected readonly visibleEligibleProducts = computed(() => this.offer().eligibleProducts.slice(0, ELIGIBLE_PREVIEW));

  protected readonly hiddenEligibleCount = computed(
    () => this.offer().eligibleProductCount - this.visibleEligibleProducts().length,
  );
}
