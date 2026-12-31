import { computed, signal } from '@angular/core';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { useI18n } from '@core/i18n';
import { log } from '@core/log';
import { reactiveState } from '@core/reactivity';
import { useToast } from '@ui/toast/use-toast';
import type { Cart } from '@shared/openapi/types.gen';
import { requestIdOf } from '@shared/utils/error';
import { useCartStore } from '@app/stores/cart';
import { $api } from '@app/utils/api';
import { describeApiError, isAborted } from '@app/utils/api-error';
import { useApiError } from './use-api-error';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';
import { usePromotionOffer } from './use-promotion-offer';
import { useStoreFeature } from './use-store-feature';

/**
 * The cart's "have a coupon code?" field, apart from its drawing
 * (`Checkout/CouponInput` and the tenants' own): the codes on the cart
 * and what each does now, the form that attaches one, and the way to take
 * them off.
 *
 * `couponRows` is Django's verdict on every attached code: the money it
 * takes off, free shipping, a gift, or why it is refused (a better
 * automatic offer won, its item left the cart, its gift ran out).
 * `promotionsEnabled` is the store's feature, and false while a wholesale
 * cart does not stack retail promotions (Django would refuse every new
 * code) unless a code is attached already, which the shopper must still
 * be able to see and remove.
 *
 * A refusal is Django's `{ detail, reason }`; the reason is the ACP
 * discount vocabulary, which the picker's verdicts read too through
 * `usePromotionOffer`, so a refusal says the same thing wherever the
 * shopper meets it. `refusalMessage` says why a code on the cart does
 * nothing now, on a wholesale cart too. `successIcon` is the success
 * toast's, for the drawing that dresses its toasts.
 */
export function useCouponInput(options: { t: ReturnType<typeof useI18n>['t']; successIcon: string }) {
  const { t } = options;
  const toast = useToast();
  const { notify } = useApiError();
  const cartStore = useCartStore();
  const { cart } = cartStore;
  const { $i18n } = useApp();
  const { rejectionMessage } = usePromotionOffer();

  // A store without promotions never renders the widget.
  const promotionsFeature = useStoreFeature('promotions');
  const couponRows = computed(() => cart()?.appliedCoupons ?? []);
  const allRefused = computed(() => couponRows().every((row) => row.rejection !== null));

  const b2bSuppressesCoupons = computed(() => {
    const b2b = cart()?.b2bPricing;
    return Boolean(b2b?.applied) && !b2b?.allowPromotions;
  });
  const promotionsEnabled = computed(() => promotionsFeature() && (!b2bSuppressesCoupons() || couponRows().length > 0));

  type CouponRow = Cart['appliedCoupons'][number];

  // Django refuses every code on such a cart, for the reason it gives a code
  // that an equal or better offer beats.
  const refusalMessage = (reason: CouponRow['rejection']) =>
    b2bSuppressesCoupons() && reason === 'discount_code_combination_disallowed'
      ? $i18n.t('promotion.rejection.wholesale')
      : rejectionMessage(reason);

  // Django accepts a code only when it changes the outcome, so a code it
  // just accepted always carries one of the three benefits.
  const appliedDescription = (row: CouponRow | undefined) => {
    if (!row) return undefined;
    if (row.amount > 0) {
      return t('applied_description', { amount: $i18n.n(row.amount, 'currency') });
    }
    if (row.freeShipping) return t('applied_free_shipping');
    if (row.gift) return t('applied_gift');
    return undefined;
  };

  const couponSchema = z.object({
    code: z
      .string({ error: t('validation.required') })
      .trim()
      .min(3, { error: t('validation.too_short') })
      .max(40, { error: t('validation.too_long') }),
  });

  const formState = reactiveState({ code: '' });
  useKeepTypedBeforeHydration(formState);
  const submitting = signal(false);
  const couponError = signal<string | null>(null);

  const applyCoupon = async () => {
    couponError.set(null);
    submitting.set(true);
    try {
      const code = formState.code.trim();
      // Django answers with the updated cart: no reload.
      await cartStore.changeCart((signal) =>
        $api('/api/cart/coupon', {
          method: 'POST',
          signal,
          body: { code },
        }),
      );
      formState.code = '';
      toast.add({
        title: t('applied_title'),
        description: appliedDescription(couponRows().find((row) => row.code === code.toUpperCase())),
        color: 'success',
        icon: options.successIcon,
      });
    } catch (error) {
      if (isAborted(error)) return;
      const described = describeApiError(error, { fallback: rejectionMessage(null) });
      couponError.set(described.code ? rejectionMessage(described.code) : described.description);
    } finally {
      submitting.set(false);
    }
  };

  const removeCoupon = async () => {
    submitting.set(true);
    try {
      await cartStore.changeCart((signal) => $api('/api/cart/coupon', { method: 'DELETE', signal }));
      couponError.set(null);
    } catch (error) {
      if (isAborted(error)) return;
      log.error({ action: 'checkout:removeCoupon', error, requestId: requestIdOf(error) });
      notify('coupon:remove', error, { title: t('remove_failed') });
    } finally {
      submitting.set(false);
    }
  };

  return {
    promotionsEnabled,
    couponRows,
    allRefused,
    refusalMessage,
    couponSchema,
    formState,
    submitting,
    couponError,
    applyCoupon,
    removeCoupon,
  };
}
