import { Component, computed, ElementRef, input, viewChild } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { ErrorBoundary } from '@core/error-boundary';
import { useSeoMeta } from '@core/head';
import { useI18n } from '@core/i18n';
import { asyncSetup, onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { useUserSession } from '@core/session';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { useToast } from '@ui/toast/use-toast';
import { methodKeyForOption } from '@shared/shipping/index';
import { CheckoutConsentOptIn } from '@app/components/checkout/consent-opt-in';
import { CheckoutDeliveryAndPayment } from '@app/components/checkout/delivery-and-payment';
import { CheckoutNoDelivery } from '@app/components/checkout/no-delivery';
import { CheckoutOffer } from '@app/components/checkout/offer';
import { CheckoutSubmitError } from '@app/components/checkout/submit-error';
import { ChunkFailureBoundary } from '@app/components/chunk-failure-boundary';
import { LegalGuaranteeReminder } from '@app/components/legal-guarantee/reminder';
import { LoyaltyRedemption } from '@app/components/loyalty/redemption';
import { OrderAwaitingPaymentReminder } from '@app/components/order/awaiting-payment-reminder';
import { Steps } from '@app/components/steps';
import { WebsideCheckoutCouponInput } from '@app/components/variants/webside/checkout/coupon-input';
import { WebsideCheckoutGiftCardInput } from '@app/components/variants/webside/checkout/gift-card-input';
import { WebsideCheckoutGuestLoyaltyCTA } from '@app/components/variants/webside/checkout/guest-loyalty-cta';
import { WebsideCheckoutItems } from '@app/components/variants/webside/checkout/items';
import { WebsideCheckoutOnlinePaymentView } from '@app/components/variants/webside/checkout/online-payment-view';
import { WebsideCheckoutPointsEarned } from '@app/components/variants/webside/checkout/points-earned';
import { WebsideCheckoutSidebar } from '@app/components/variants/webside/checkout/sidebar';
import { WebsideCheckoutStepPayment } from '@app/components/variants/webside/checkout/step-payment';
import { WebsideCheckoutStepPersonalInfo } from '@app/components/variants/webside/checkout/step-personal-info';
import { WebsideCheckoutStepShipping } from '@app/components/variants/webside/checkout/step-shipping';
import { WebsideCheckoutStockErrorAlert } from '@app/components/variants/webside/checkout/stock-error-alert';
import { WebsideCheckoutTermsNotice } from '@app/components/variants/webside/checkout/terms-notice';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useCheckoutForm } from '@app/composables/use-checkout-form';
import { useCheckoutPlace } from '@app/composables/use-checkout-place';
import { useCheckoutStepForm } from '@app/composables/use-checkout-step-form';
import { useCheckoutSubmit } from '@app/composables/use-checkout-submit';
import { useNewsletterOptIn } from '@app/composables/use-newsletter-signup';
import { useQuotedPayWayOptions } from '@app/composables/use-quoted-pay-way-options';
import { useCartStore } from '@app/stores/cart';
import { CHECKOUT_STEP, paymentOrderCtaLabel } from '@app/utils/checkout-order';
import { formatCountdown } from '@app/utils/countdown';

@Component({
  selector: 'app-webside-storefront-checkout',
  imports: [
    CheckoutConsentOptIn,
    CheckoutDeliveryAndPayment,
    CheckoutNoDelivery,
    CheckoutOffer,
    CheckoutSubmitError,
    ChunkFailureBoundary,
    ErrorBoundary,
    LegalGuaranteeReminder,
    LoyaltyRedemption,
    OrderAwaitingPaymentReminder,
    Steps,
    UiAlert,
    UiDynamic,
    UiSlot,
    WebsideCheckoutCouponInput,
    WebsideCheckoutGiftCardInput,
    WebsideCheckoutGuestLoyaltyCTA,
    WebsideCheckoutItems,
    WebsideCheckoutOnlinePaymentView,
    WebsideCheckoutPointsEarned,
    WebsideCheckoutSidebar,
    WebsideCheckoutStepPayment,
    WebsideCheckoutStepPersonalInfo,
    WebsideCheckoutStepShipping,
    WebsideCheckoutStockErrorAlert,
    WebsideCheckoutTermsNotice,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './checkout.html',
})
export class WebsideStorefrontCheckout {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly CHECKOUT_STEP = CHECKOUT_STEP;
  protected readonly UiButton = UiButton;
  protected readonly formatCountdown = formatCountdown;

  private readonly stepper = viewChild<ElementRef<HTMLElement>>('stepperRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { loggedIn } = useUserSession();
    const { t, n } = useI18n();
    const toast = useToast();
    const cartStore = useCartStore();
    const { cart } = cartStore;
    const {
      formState,
      selectedPayWay,
      selectedCountry,
      payWays,
      countryOptions,
      deliveryUnavailable,
      postcodeExample,
      regionOptions,
      retryRegions,
      payWayOptions,
      step1Schema,
      step2Schema,
      step3Schema,
      savedAddresses,
      selectedSavedAddressId,
      selectSavedAddress,
      editSelectedAddress,
      addressEntryMode,
      useNewAddress,
      b2bInvoicingEnabled,
      acsEnabled,
      refetchShippingOptions,
      shippingOptionsError,
      shippingOverWeight,
      retryShippingOptions,
      shippingOptions,
    } = await useCheckoutForm();
    // The order's newsletter box: unticked, offered when the store can honour
    // it, asked for once the order exists.
    const newsletter = await scope(() =>
      useNewsletterOptIn({ source: 'checkout', failureTitle: () => t('newsletter_failed') }),
    );
    const {
      currentStep,
      stepErrors,
      quote,
      quotedFor,
      quotePending,
      quoteRefusal,
      retryQuote,
      offer,
      offerBusy,
      addOffer,
      createdOrder,
      isSubmitting,
      orderHeld,
      giftCards,
      stockError,
      submitError,
      retryWait,
      legalTextsChanged,
      paymentProvider,
      isOnlinePayment,
      awaitsOnlinePayment,
      onSubmit,
      nextStep,
      prevStep,
      backToForm,
      onPaymentError,
      onLoyaltyRedeemed,
      onLoyaltyCleared,
      onGiftCardApplied,
      onGiftCardRemoved,
      fireInitiateCheckout,
    } = scope(() =>
      useCheckoutSubmit({
        formState,
        selectedPayWay,
        payWays,
        selectedCountry,
        refetchShippingOptions,
        shippingOverWeight,
        onOrderCreated: (order) => newsletter.subscribeIfAsked(order.email),
      }),
    );
    // The pay ways at the fee the quote charges for each.
    const quotedPayWayOptions = scope(() => useQuotedPayWayOptions(payWayOptions, quote));
    // Meta Pixel: InitiateCheckout fires once when the customer lands on
    // the checkout page. The eventID is stashed inside useCheckoutSubmit
    // so the order POST body forwards it to Django for server-side dedup.
    scope(() =>
      onMounted(() => {
        if (!deliveryUnavailable()) fireInitiateCheckout();
      }),
    );
    // Summary of the selected shipping method, surfaced on the payment
    // step in the right sidebar so the shopper can verify their pick
    // without scrolling back. ``null`` on earlier steps so the alert
    // stays hidden until shipping has actually been chosen.
    //
    // ``logoPath`` is sourced from the matching ``/api/v1/shipping/options``
    // row (the same source the picker uses) so the sidebar mirrors what
    // the shopper saw at step 2 — and the operator gets a single edit
    // surface in Django admin that propagates everywhere.
    const shippingLogoPath = computed(() => {
      const method = formState.shippingMethod;
      if (!method) return null;
      const match = shippingOptions().find((o) => methodKeyForOption(o) === method);
      return match?.logoPath ?? null;
    });
    const shippingSummary = computed(() => {
      if (currentStep() !== 2) return null;
      const method = formState.shippingMethod;
      const logoPath = shippingLogoPath();
      if (method === 'box_now_locker') {
        const locker = formState.boxnowLocker;
        return {
          method,
          logoPath,
          lockerName: locker?.name ?? null,
          lockerId: formState.boxnowLockerId || null,
          lockerAddress: locker?.addressLine1 ?? null,
        };
      }
      if (method === 'acs_smartpoint') {
        const station = formState.acsStation;
        return {
          method,
          logoPath,
          lockerName: station?.name ?? null,
          lockerId: formState.acsStationExternalId || null,
          lockerAddress: [station?.addressLine1, station?.city].filter(Boolean).join(', ') || null,
        };
      }
      return { method, logoPath };
    });
    // The button, the stepper and the retry all submit the active step's form.
    const { submitButton, submitStep, onStepSelect } = scope(() => useCheckoutStepForm(currentStep));
    const sidebarCtaLabel = computed(() =>
      currentStep() === 2 ? paymentOrderCtaLabel(isOnlinePayment(), quote()?.amountDue, t, n) : t('continue'),
    );
    // An order is only placed at a total the shopper sees: on the payment
    // step Place order waits for one, and says why while there is none (the
    // quote is refused, or never answered).
    const quoteMissing = computed(() => currentStep() === 2 && !quotePending() && !quote()?.expectedTotal);
    // The button never loses the focus over it: `aria-disabled`, and the submit
    // does nothing meanwhile (`orderHeld`).
    const sidebarCtaHeld = computed(() => currentStep() === 2 && orderHeld());
    const sidebarCtaBusy = computed(() => sidebarCtaHeld() && (isSubmitting() || quotePending()));
    const loadingIcon = scope(() => useAppConfig().ui.icons.loading);
    const sidebarCtaIcon = computed(() => {
      if (sidebarCtaBusy()) return loadingIcon;
      return currentStep() === 2 ? undefined : 'i-heroicons-arrow-right';
    });
    /** The order can be sent again from an alert: on the payment step alone, as its form is what it submits. */
    const canRetryOrder = computed(() => currentStep() === 2 && !orderHeld());
    // Hide the sidebar CTA while the online-payment view owns the main
    // column — that view ships its own Pay / Back controls.
    const showSidebarCta = computed(() => !awaitsOnlinePayment());
    scope(() => useCheckoutPlace(currentStep, awaitsOnlinePayment, this.stepper));
    const onBoundaryError = (error: unknown) => {
      log.error({ action: 'checkout:boundary', error });
      toast.add({
        title: t('payment_error_title'),
        description: t('payment_error_description'),
        color: 'error',
      });
    };
    const handleBoundaryRetry = (error: unknown, clearError: () => void) => {
      log.warn('checkout:boundary-retry', String((error as Error)?.message ?? ''));
      clearError();
    };
    scope(() =>
      useSeoMeta({
        title: () => t('title'),
      }),
    );
    return {
      loggedIn,
      t,
      cart,
      formState,
      selectedCountry,
      countryOptions,
      deliveryUnavailable,
      postcodeExample,
      regionOptions,
      retryRegions,
      step1Schema,
      step2Schema,
      step3Schema,
      savedAddresses,
      selectedSavedAddressId,
      selectSavedAddress,
      editSelectedAddress,
      addressEntryMode,
      useNewAddress,
      b2bInvoicingEnabled,
      acsEnabled,
      shippingOptionsError,
      shippingOverWeight,
      retryShippingOptions,
      shippingOptions,
      newsletter,
      currentStep,
      stepErrors,
      quote,
      quotedFor,
      quotePending,
      quoteRefusal,
      retryQuote,
      offer,
      offerBusy,
      addOffer,
      createdOrder,
      giftCards,
      stockError,
      submitError,
      retryWait,
      legalTextsChanged,
      paymentProvider,
      awaitsOnlinePayment,
      onSubmit,
      nextStep,
      prevStep,
      backToForm,
      onPaymentError,
      onLoyaltyRedeemed,
      onLoyaltyCleared,
      onGiftCardApplied,
      onGiftCardRemoved,
      quotedPayWayOptions,
      shippingSummary,
      submitButton,
      submitStep,
      onStepSelect,
      sidebarCtaLabel,
      quoteMissing,
      sidebarCtaHeld,
      sidebarCtaBusy,
      sidebarCtaIcon,
      canRetryOrder,
      showSidebarCta,
      onBoundaryError,
      handleBoundaryRetry,
    };
  });
}
