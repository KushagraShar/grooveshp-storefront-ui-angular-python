import { Component, computed, input, output } from '@angular/core';
import * as z from 'zod';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSubmitEvent } from '@ui/form/form-validation';
import { UiIcon } from '@ui/icon/icon';
import { UiInputNumber } from '@ui/input-number/input-number';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './points-panel.i18n';

/**
 * Points redemption on the payment page, as the boards draw it: the
 * balance, a field and "Redeem", and what the points are worth here.
 * Redeeming only records the intent — the order-create call spends the
 * points — so the panel shows what the page holds (`redemption`) rather
 * than a state of its own: when the page drops a redemption Django
 * refused, the panel follows.
 *
 * Self-gated like every loyalty surface: the store has the `loyalty`
 * feature, a ratio that redeems something,
 * and wholesale carts left out unless the merchant lets them in
 * (B2B_LOYALTY_ENABLED). The webside tree
 * keeps `Loyalty/Redemption`.
 */
interface Redemption {
  amount: number;
  currency: string;
  points: number;
}

@Component({
  selector: 'app-checkout-points-panel',
  imports: [UiButton, UiForm, UiFormField, UiIcon, UiInputNumber, UiSkeleton],
  host: { 'data-host': '' },
  templateUrl: './points-panel.html',
})
export class CheckoutPointsPanel {
  readonly currency = input.required<string>();

  /**
   * The most the points may take off: the goods after the offers (the
   * checkout quote's `freeThresholdValue`), the cap Django redeems under.
   * `null` while there is no quote (not answered yet, or refused): no new
   * points are taken then, since Django may not accept them, and the panel
   * says so rather than name a cap of 0; a redemption already held can
   * still be removed.
   */
  readonly maxDiscountAmount = input.required<number | null>();

  /** The redemption the page holds, or `null`. */
  readonly redemption = input.required<Redemption | null>();

  readonly redeemed = output<Redemption>();
  readonly cleared = output<void>();

  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/Checkout/PointsPanel', MESSAGES);
  private readonly loyalty = useLoyalty();
  private readonly settings = useLoyaltySettings();
  protected readonly values = this.loyalty.fetchSummary();
  private readonly cartStore = useCartStore();
  private readonly loyaltyEnabled = useStoreFeature('loyalty');

  private readonly b2bSuppressesLoyalty = computed(() => {
    const b2b = this.cartStore.cart()?.b2bPricing;
    return Boolean(b2b?.applied) && !b2b?.allowLoyalty;
  });

  // Points per 1 €, or null when the store redeems nothing: a ratio of 0
  // is a real setting, and dividing by it offered an infinite discount.
  protected readonly ratio = computed(() => {
    const value = this.settings()?.redemptionRatioEur;
    return value && value > 0 ? value : null;
  });

  protected readonly enabled = computed(
    () => this.loyaltyEnabled() && this.ratio() !== null && !this.b2bSuppressesLoyalty(),
  );

  protected readonly balance = computed(() => this.values.data()?.pointsBalance ?? 0);

  protected readonly maxPoints = computed(() => {
    if (this.ratio() === null || this.maxDiscountAmount() === null) return 0;
    return Math.min(this.balance(), Math.floor(this.maxDiscountAmount()! * this.ratio()!));
  });

  protected readonly worth = (points: number) =>
    this.ratio() === null ? 0 : Math.round((points / this.ratio()!) * 100) / 100;

  protected readonly schema = computed(() =>
    z.object({
      points: z
        .number({ error: this.i18n.t('validation.required') })
        .int()
        .min(1, { error: this.i18n.t('validation.min_points') })
        .max(this.balance(), { error: this.i18n.t('validation.exceeds_balance') })
        .max(this.maxPoints(), { error: this.i18n.t('validation.exceeds_items') }),
    }),
  );

  protected readonly state = reactiveState({ points: undefined as number | undefined });

  protected readonly redeem = (event: FormSubmitEvent<z.output<ReturnType<typeof this.schema>>>) => {
    const points = event.data.points;
    this.redeemed.emit({ amount: this.worth(points), currency: this.currency(), points });
    this.state.points = undefined;
  };

  constructor() {
    useKeepTypedBeforeHydration(this.state);
  }
}
