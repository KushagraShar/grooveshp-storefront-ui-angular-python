import { Component, computed, input, output, signal } from '@angular/core';
import * as z from 'zod';
import { reactiveState } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInputNumber } from '@ui/input-number/input-number';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { useToast } from '@ui/toast/use-toast';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useLoyalty } from '@app/composables/use-loyalty';
import { useLoyaltySettings } from '@app/composables/use-loyalty-settings';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useCartStore } from '@app/stores/cart';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './redemption.i18n';

@Component({
  selector: 'app-loyalty-redemption',
  imports: [UiAlert, UiButton, UiForm, UiFormField, UiInputNumber, UiSkeleton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './redemption.html',
})
export class LoyaltyRedemption {
  readonly currency = input.required<string>();

  /**
   * The most the points may take off: the goods after the offers (the
   * checkout quote's `freeThresholdValue`), the cap Django redeems under.
   * `null` while there is no quote (not answered yet, or refused): no new
   * points are taken then, since Django may not accept them, and the
   * component says so; an applied redemption can still be dismissed.
   */
  readonly maxDiscountAmount = input.required<number | null>();

  readonly redeemed = output<{ amount: number; currency: string; points: number }>();
  readonly cleared = output<void>();

  protected readonly cx = cx;
  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/Loyalty/Redemption', MESSAGES);
  private readonly toast = useToast();

  // Loyalty composable with new API
  private readonly loyalty = useLoyalty();

  private readonly settings = useLoyaltySettings();
  protected readonly values = this.loyalty.fetchSummary();

  // Self-gate on the loyalty feature so parents don't have to. Other loyalty
  // surfaces (PointsBadge, PointsEarned, GuestLoyaltyCTA) follow the same
  // self-gating pattern; keeping this consistent means adding a new caller
  // never silently shows "Εξαργύρωση Πόντων" when the owner has disabled
  // the system in admin.
  // Wholesale carts sit outside the loyalty program unless the merchant
  // opts in (B2B_LOYALTY_ENABLED): order creation drops the redemption on
  // them, so offering it here would burn nothing and discount nothing.
  // Self-gated for the same reason as the loyalty feature above.
  private readonly cartStore = useCartStore();

  private readonly b2bSuppressesLoyalty = computed(() => {
    const b2b = this.cartStore.cart()?.b2bPricing;
    return Boolean(b2b?.applied) && !b2b?.allowLoyalty;
  });

  // The store's redemption ratio (points per 1 EUR), or null when it
  // redeems nothing: a ratio of 0 is a real setting, and dividing by it
  // offered unbounded points at an infinite discount.
  private readonly redemptionRatio = computed(() => {
    const ratio = this.settings()?.redemptionRatioEur;
    return ratio && ratio > 0 ? ratio : null;
  });

  private readonly loyaltyFeature = useStoreFeature('loyalty');

  protected readonly loyaltyEnabled = computed(
    () => this.loyaltyFeature() && this.redemptionRatio() !== null && !this.b2bSuppressesLoyalty(),
  );

  // Component state - no API call, just local intent
  protected readonly applied = signal(false);

  protected readonly redemptionError = signal<string | null>(null);

  // Computed for loading state (compatible with template)
  protected readonly loading = computed(() => this.values.status() === 'pending');

  // Computed properties
  private readonly availableBalance = computed(() => this.values.data()?.pointsBalance || 0);

  // Max redeemable points: capped by both balance and products total
  protected readonly maxRedeemablePoints = computed(() => {
    if (this.redemptionRatio() === null) return 0;
    if (this.maxDiscountAmount() === null) return 0;
    const maxFromProductsTotal = Math.floor(this.maxDiscountAmount()! * this.redemptionRatio()!);
    return Math.min(this.availableBalance(), maxFromProductsTotal);
  });

  // Track applied points for display
  protected readonly appliedPoints = signal(0);

  // Update displayed balance after applying
  protected readonly displayedBalance = computed(() => {
    if (this.applied()) {
      return this.availableBalance() - this.appliedPoints();
    }
    return this.availableBalance();
  });

  // Calculate discount based on points using the admin-configured ratio
  protected readonly calculateDiscount = (points: number) => {
    if (points === 0 || this.redemptionRatio() === null) return '0.00';
    return (points / this.redemptionRatio()!).toFixed(2);
  };

  // Validation schema
  protected readonly redemptionSchema = z.object({
    pointsToRedeem: z
      .number({ error: this.i18n.t('validation.required') })
      .min(1, { error: this.i18n.t('validation.min_points') })
      .refine((val) => val <= this.availableBalance(), { error: this.i18n.t('validation.exceeds_balance') })
      .refine((val) => val <= this.maxRedeemablePoints(), { error: this.i18n.t('validation.exceeds_products_total') })
      .optional(),
  });

  // Form state
  protected readonly formState = reactiveState({
    pointsToRedeem: undefined as number | undefined,
  });

  // Handle redemption - just store intent locally, actual redemption happens at order creation
  protected readonly handleRedeem = async () => {
    // Clear previous errors
    this.redemptionError.set(null);

    // Treat 0 or empty as clearing the redemption
    if (!this.formState.pointsToRedeem) {
      if (this.applied()) {
        this.clearRedemption();
      }
      this.formState.pointsToRedeem = undefined;
      return;
    }

    // Client-side validation
    const validation = this.redemptionSchema.safeParse({ pointsToRedeem: this.formState.pointsToRedeem });
    if (!validation.success) {
      const firstError = validation.error.issues[0];
      if (firstError) {
        this.redemptionError.set(firstError.message);
      }
      return;
    }

    const points = this.formState.pointsToRedeem!;
    const discountAmount = parseFloat(this.calculateDiscount(points));

    this.applied.set(true);
    this.appliedPoints.set(points);

    // Emit intent with points count so checkout page can include it in the order request
    this.redeemed.emit({
      amount: discountAmount,
      currency: this.currency(),
      points,
    });

    // Show success toast
    this.toast.add({
      title: this.i18n.t('discount_applied'),
      description: this.i18n.t('redemption_success_description', {
        points,
        amount: discountAmount,
        currency: this.currency(),
      }),
      color: 'success',
    });

    // Reset form
    this.formState.pointsToRedeem = undefined;
  };

  // Allow clearing the applied discount
  private readonly clearRedemption = () => {
    this.applied.set(false);
    this.appliedPoints.set(0);
    this.cleared.emit();
  };

  constructor() {
    useKeepTypedBeforeHydration(this.formState);
  }

  protected onOpenChange(open: boolean) {
    if (!open) this.clearRedemption();
  }
}
