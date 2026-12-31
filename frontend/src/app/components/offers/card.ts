import { Component, computed, input, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import type { PublicPromotion } from '@shared/openapi/types.gen';
import { usePromotionOffer } from '@app/composables/use-promotion-offer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './card.i18n';
import { OffersProductChip } from './product-chip';

// A card is one column of a three-up grid, so it shows a handful of
// tiles and counts the rest. The serializer already caps its preview.
const ELIGIBLE_PREVIEW = 3;

/**
 * One offer on the `/offers` page, as the board draws it: the benefit
 * as a figure, whether it needs a code, what it is and on what terms,
 * the products or categories it applies to — linked, not described —
 * and the one thing a shopper does with it: take the code to checkout,
 * copied in one tap, or hear that it applies by itself.
 *
 * Only what the payload carries is drawn. A category-scoped offer links
 * to its categories; a product-scoped one shows its products as tiles
 * that open them. Nothing links to "the offer" as a destination because
 * an offer has none of its own.
 */
@Component({
  selector: 'app-offers-card',
  imports: [OffersProductChip, UiBadge, UiButton, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class OffersCard {
  readonly offer = input.required<PublicPromotion>();
  readonly clipboardSupported = input.required<boolean>();

  readonly copied = output<string>();

  readonly rootClass = input<ClassValue>();

  protected readonly cx = cx;

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/Offers/Card', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly promotionOffer = usePromotionOffer();

  protected readonly visibleEligibleProducts = computed(() => this.offer().eligibleProducts.slice(0, ELIGIBLE_PREVIEW));

  protected readonly hiddenEligibleCount = computed(
    () => this.offer().eligibleProductCount - this.visibleEligibleProducts().length,
  );

  protected readonly isCode = computed(() => this.offer().trigger === 'CODE');
}
