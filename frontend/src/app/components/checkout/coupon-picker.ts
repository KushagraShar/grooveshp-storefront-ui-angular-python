import { NgTemplateOutlet } from '@angular/common';
import { Component, output } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiDrawer } from '@ui/drawer/drawer';
import { UiModal } from '@ui/modal/modal';
import { useCouponPicker } from '@app/composables/use-coupon-picker';
import { useDevice } from '@app/composables/use-device';
import { usePromotionOffer } from '@app/composables/use-promotion-offer';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './coupon-picker.i18n';

/**
 * "Διαθέσιμα κουπόνια (x)" — the coupons this cart can use, pre-judged.
 *
 * Typing a code is a guessing game the store already knows the answer
 * to. Django returns every coupon the shopper may be offered (the ones
 * the store advertises, plus the personal ones assigned to a signed-in
 * customer) with the verdict `CouponService.apply` would give for the
 * cart as it stands, so a disabled row here and a refusal on apply can
 * never disagree.
 *
 * Phones and tablets open it as a bottom sheet, wider screens as a
 * dialog.
 *
 * The count on the trigger is the ELIGIBLE coupons only — a number
 * counting codes the shopper cannot use would be a broken promise
 * before the modal even opens.
 */
@Component({
  selector: 'app-checkout-coupon-picker',
  imports: [NgTemplateOutlet, UiBadge, UiButton, UiDrawer, UiModal, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './coupon-picker.html',
})
export class CheckoutCouponPicker {
  readonly applied = output<string>();

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/Checkout/CouponPicker', MESSAGES);
    const { conditions, rejectionMessage } = usePromotionOffer();
    const { isMobileOrTablet } = useDevice();
    const { open, submitting, rows, triggerLabel, savingLabel, applyCoupon } = await useCouponPicker({
      t,
      successIcon: 'i-lucide-circle-check',
      onApplied: (code) => this.applied.emit(code),
    });
    return {
      t,
      conditions,
      rejectionMessage,
      isMobileOrTablet,
      open,
      submitting,
      rows,
      triggerLabel,
      savingLabel,
      applyCoupon,
    };
  });
}
