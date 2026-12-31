import { Component, computed, input, signal, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useId } from '@core/id';
import { nextRender, setup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { TranslatedText } from '@core/translated-text';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import type { QuoteCheckoutOffer } from '@shared/openapi/types.gen';
import type { GA4PromotionData } from '@shared/types/ga4';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { ProductPricePerUnit } from '@app/components/product/price-per-unit';
import { useGA4, useGA4Visibility } from '@app/composables/use-ga4';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { describeApiError } from '@app/utils/api-error';
import { MESSAGES } from './offer.i18n';

/**
 * The one product the checkout offers to add to the order (the quote's
 * `checkoutOffer`, `useCheckoutSubmit`), under the lines of the summary.
 * One component for every design, painted with tokens.
 *
 * Nothing is added or ticked beforehand: only the press adds it (Directive
 * 2011/83/EU art. 22). It is a tied offer, not a price reduction (Commission
 * notice 2021/C 526/02), so the line says its condition and what the other
 * price is, with no percentage and no struck-through price. Goods sold by
 * weight or volume say beside each of the two what a unit costs
 * (`pricePerUnit`, whose `priorAmount` is that of `price`); that text and the
 * line above it are locked (`shared/constants/locked-texts.ts`). Both prices are Django's. The
 * offer's own name is the store's and may hold a "-50%", so it goes to the
 * events and is not shown.
 *
 * The button is never `disabled` (nor `loading`, which disables it): that
 * drops the keyboard's focus. The row leaves once the product is in the cart,
 * and the focus with it, so the line that says it was added takes both the
 * row's place and the focus.
 */
@Component({
  selector: 'app-checkout-offer',
  imports: [ImgWithFallback, ProductPricePerUnit, TranslatedText, UiButton, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './offer.html',
})
export class CheckoutOffer {
  readonly offer = input.required<QuoteCheckoutOffer | null>();

  /** The quote's currency. */
  readonly currency = input<string>();

  /** The offer cannot be added now: the quote is on its way, or an order is. */
  readonly busy = input.required<boolean>();

  /** Adds one unit, and rejects with Django's refusal. */
  readonly add = input.required<() => Promise<void>>();

  protected readonly cx = cx;

  private readonly rowRef = viewChild<ElementRef<HTMLElement>>('rowRef');
  private readonly row = computed(() => this.rowRef()?.nativeElement);
  private readonly outcomeLineRef = viewChild<ElementRef<HTMLElement>>('outcomeLineRef');
  private readonly outcomeLine = computed(() => this.outcomeLineRef()?.nativeElement);

  protected readonly vm = setup(() => {
    const i18n = useStoreI18n('components/Checkout/Offer', MESSAGES);
    const { t, n } = i18n;
    const ga4 = useGA4();
    const headingId = useId();
    const outcome = signal<{ text: string; failed: boolean } | null>(null);
    // The next quote takes the row away before the add is over: the live region
    // stays between the two, as one made with its text already in it is not read.
    const adding = signal(false);
    /** What a unit of it costs at each of the two prices; none for a product whose pack states no quantity. */
    const perUnit = computed(() => this.offer()?.pricePerUnit ?? null);
    const price = (amount: number) => n(amount, { key: 'currency', currency: this.currency() });
    const promotionOf = (offer: QuoteCheckoutOffer): GA4PromotionData => ({
      promotion_id: String(offer.promotionId),
      promotion_name: offer.name,
      creative_name: offer.product.name,
      creative_slot: 'checkout_summary',
    });
    const viewed = reactiveState(new Set<number>());
    useGA4Visibility(
      ga4.canTrack,
      () => (this.row() && this.offer() && !viewed.has(this.offer()!.promotionId) ? [this.row()!] : []),
      () => {
        if (!this.offer()) return;
        ga4.trackViewPromotion(promotionOf(this.offer()!));
        viewed.add(this.offer()!.promotionId);
      },
    );
    const onAdd = async () => {
      const offered = this.offer();
      if (!offered || this.busy()) return;
      outcome.set(null);
      adding.set(true);
      ga4.trackSelectPromotion(promotionOf(offered));
      try {
        await this.add()();
        outcome.set({ text: t('added', { name: offered.product.name }), failed: false });
      } catch (error: unknown) {
        outcome.set({ text: describeApiError(error, { fallback: t('failed') }).description, failed: true });
      } finally {
        adding.set(false);
      }
      await nextRender();
      // The button went with its row while it had the focus. A shopper who moved
      // on meanwhile keeps their place, and the live region tells them.
      if (this.offer()?.product.id !== offered.product.id && document.activeElement === document.body) {
        this.outcomeLine()?.focus({ preventScroll: true });
      }
    };
    return { i18n, t, headingId, outcome, adding, perUnit, price, onAdd };
  });
}
