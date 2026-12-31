import { Component, input } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCollapsible } from '@ui/collapsible/collapsible';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { useToast } from '@ui/toast/use-toast';
import { useCopy } from '@app/composables/use-copy';
import { useProductPromotions } from '@app/composables/use-public-promotions';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { ProductOfferRow } from './offer-row';
import { MESSAGES } from './offers.i18n';

/**
 * "Offers for this product" — the card under the product's buy button.
 *
 * Automatic promotions only reveal themselves once the cart already
 * qualifies, and a coupon only once it is typed, so a shopper standing
 * on a product page could not tell that this exact item is 20% off or
 * is the gift on a 59 € order. Django resolves scope and exclusions
 * with the same rules the cart engine uses and returns the RELATION
 * that makes each offer relevant, so nothing here is guessed from
 * `targetScope`.
 *
 * The specific offers (the promotion names this product, gives it away,
 * or targets its category) are listed open and counted in the header;
 * store-wide ones fold behind a "Store-wide offers (N)" row. Every live
 * promotion applies to every product on an ORDER-scoped campaign, so
 * leading with those would bury the one line that is actually about the
 * item in front of the shopper. With nothing specific, the store-wide
 * list is the card and opens by default.
 *
 * Two-tier gate, fail CLOSED — plan flag AND merchant runtime setting,
 * the commercial-feature pattern. Django applies the same two tiers and
 * answers 404, so an ungated request renders nothing either way.
 */
@Component({
  selector: 'app-product-offers',
  imports: [ProductOfferRow, UiBadge, UiButton, UiCollapsible, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './offers.html',
})
export class ProductOffers {
  readonly productId = input.required<number>();

  protected readonly String = String;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Product/Offers', MESSAGES);
    const toast = useToast();
    const { copy, isSupported: clipboardSupported } = useCopy();
    const { rows, specific, storeWide, openCount } = await useProductPromotions(() => this.productId());
    async function copyCode(code: string) {
      if (!(await copy(code, { reveal: true }))) return;
      toast.add({
        title: t('promotion.code_copied'),
        description: code,
        color: 'success',
        icon: 'i-lucide-clipboard-check',
      });
    }
    return { t, clipboardSupported, rows, specific, storeWide, openCount, copyCode };
  });
}
