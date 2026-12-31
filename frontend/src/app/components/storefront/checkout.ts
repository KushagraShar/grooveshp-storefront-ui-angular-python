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
import { CheckoutCouponInput } from '@app/components/checkout/coupon-input';
import { CheckoutDeliveryAndPayment } from '@app/components/checkout/delivery-and-payment';
import { CheckoutGiftCardInput } from '@app/components/checkout/gift-card-input';
import { CheckoutGuestLoyaltyCTA } from '@app/components/checkout/guest-loyalty-cta';
import { CheckoutItems } from '@app/components/checkout/items';
import { CheckoutNoDelivery } from '@app/components/checkout/no-delivery';
import { CheckoutOffer } from '@app/components/checkout/offer';
import { CheckoutOnlinePaymentView } from '@app/components/checkout/online-payment-view';
import { CheckoutPointsEarned } from '@app/components/checkout/points-earned';
import { CheckoutPointsPanel } from '@app/components/checkout/points-panel';
import { CheckoutProgressSteps } from '@app/components/checkout/progress-steps';
import { CheckoutSidebar } from '@app/components/checkout/sidebar';
import { CheckoutStepPayment } from '@app/components/checkout/step-payment';
import { CheckoutStepPersonalInfo } from '@app/components/checkout/step-personal-info';
import { CheckoutStepShipping } from '@app/components/checkout/step-shipping';
import { CheckoutStockErrorAlert } from '@app/components/checkout/stock-error-alert';
import { CheckoutSubmitError } from '@app/components/checkout/submit-error';
import { ChunkFailureBoundary } from '@app/components/chunk-failure-boundary';
import { OrderAwaitingPaymentReminder } from '@app/components/order/awaiting-payment-reminder';
import { PageTitle } from '@app/components/page/title';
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
  selector: 'app-storefront-checkout',
  imports: [
    CheckoutCouponInput,
    CheckoutDeliveryAndPayment,
    CheckoutGiftCardInput,
    CheckoutGuestLoyaltyCTA,
    CheckoutItems,
    CheckoutNoDelivery,
    CheckoutOffer,
    CheckoutOnlinePaymentView,
    CheckoutPointsEarned,
    CheckoutPointsPanel,
    CheckoutProgressSteps,
    CheckoutSidebar,
    CheckoutStepPayment,
    CheckoutStepPersonalInfo,
    CheckoutStepShipping,
    CheckoutStockErrorAlert,
    CheckoutSubmitError,
    ChunkFailureBoundary,
    ErrorBoundary,
    OrderAwaitingPaymentReminder,
    PageTitle,
    UiAlert,
    UiButton,
    UiDynamic,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './checkout.html',
})
export class StorefrontCheckout {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly Boolean = Boolean;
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
      addressIdsNeedingUpdate,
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
      loyaltyDiscount,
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
    // The button, the stepper and the retry all submit the active step's form.
    const { submitButton, submitStep, onStepSelect } = scope(() => useCheckoutStepForm(currentStep));
    // An order is only placed at a total the shopper sees: on the payment
    // step the button waits for one, and says why while there is none (the
    // quote is refused, or never answered).
    const quoteMissing = computed(() => currentStep() === 2 && !quotePending() && !quote()?.expectedTotal);
    // The button never loses the focus over it: `aria-disabled`, and the submit
    // does nothing meanwhile (`orderHeld`).
    const ctaHeld = computed(() => currentStep() === 2 && orderHeld());
    const ctaBusy = computed(() => ctaHeld() && (isSubmitting() || quotePending()));
    const loadingIcon = scope(() => useAppConfig().ui.icons.loading);
    /** The order can be sent again from an alert: on the payment step alone, as its form is what it submits. */
    const canRetryOrder = computed(() => currentStep() === 2 && !orderHeld());
    // "Pay …" names the quote's amount due, the summary's total and the one
    // the order is placed at.
    const ctaLabel = computed(() => {
      if (currentStep() === 0) return t('continue_to_delivery');
      if (currentStep() === 1) return t('continue_to_payment');
      return paymentOrderCtaLabel(isOnlinePayment(), quote()?.amountDue, t, n);
    });
    // The online-payment view owns the main column once the order exists:
    // it has its own Pay / Back controls.
    const showNavigation = computed(() => !awaitsOnlinePayment());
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
      n,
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
      addressIdsNeedingUpdate,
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
      isSubmitting,
      loyaltyDiscount,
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
      submitButton,
      submitStep,
      onStepSelect,
      quoteMissing,
      ctaHeld,
      ctaBusy,
      loadingIcon,
      canRetryOrder,
      ctaLabel,
      showNavigation,
      onBoundaryError,
      handleBoundaryRetry,
    };
  });
}
