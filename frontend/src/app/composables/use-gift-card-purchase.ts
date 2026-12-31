import { computed, signal } from '@angular/core';
import type { Stripe, StripeCardElement, StripeElements } from '@stripe/stripe-js';
import { useApp } from '@core/app-context';
import { useLazyAsyncData } from '@core/async-data';
import { useI18n } from '@core/i18n';
import { nextRender } from '@core/lifecycle';
import { log } from '@core/log';
import { toValue, watch, writableComputed } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useRequestHeaders } from '@core/request';
import { useScriptStripe } from '@core/scripts';
import type { PaymentProviderEnum, PayWay, ShownLegalDocumentRequest } from '@shared/openapi/types.gen';
import { zPaymentProviderEnum } from '@shared/openapi/zod.gen';
import type { Pagination } from '@shared/types/pagination';
import { useTenantStore } from '@app/stores/tenant';
import { $api } from '@app/utils/api';
import { apiErrorBodyOf, describeApiError } from '@app/utils/api-error';
import { legalTextRefusalOf } from '@app/utils/checkout-order';
import { giftCardAmountBound } from '@app/utils/gift-card-amount';
import { giftCardValidityDays } from '@app/utils/gift-card-validity';
import { useCheckoutLegalTexts } from './use-checkout-legal-texts';
import { usePageHold } from './use-page-hold';
import { useStoreSettings } from './use-store-settings';

/**
 * Buying a gift card: the amounts the store sells (its settings), the
 * card processors it takes the payment through, the purchase request,
 * and the card payment in place when the processor answers with a
 * client secret (a hosted processor sends the buyer to its own page).
 *
 * A purchase names the version of the terms of use and the privacy policy
 * the page's notice links, as an order does (`useCheckoutLegalTexts`): none
 * starts while one of them changed since the buyer was shown it, or has no
 * text in the page's language.
 *
 * Shared by every drawing of the page (`components/storefront/gift-cards.ts`
 * and the webside copy); each keeps its own form, steps and copy. The error
 * lines are the calling page's `errors.*` messages. Call it in the body's
 * `asyncSetup`.
 */
export interface GiftCardPurchaseForm {
  amount: number | undefined;
  buyerEmail: string;
  recipientEmail: string;
  recipientName: string;
  senderName: string;
  message: string;
}

export interface GiftCardPurchaseInputs {
  /** The page's form, read when the purchase starts. */
  form: GiftCardPurchaseForm;
  /** When to email the card (ISO); left out, Django sends it right after payment. */
  deliverAt?: MaybeSignal<string | undefined>;
  /** The card payment went through. */
  onPaid: () => void;
  /** The page's own `t`: the error lines are in its messages. */
  t: ReturnType<typeof useI18n>['t'];
}

// The card processors a gift card can be paid through, primary first.
// Typed by the generated enum (Django's payment registry), so a provider
// Django drops fails the build here instead of matching nothing.
const GIFT_CARD_PROVIDERS: readonly PaymentProviderEnum[] = [
  zPaymentProviderEnum.enum.viva_wallet,
  zPaymentProviderEnum.enum.stripe,
];

export function useGiftCardPurchase({ form, deliverAt, onPaid, t }: GiftCardPurchaseInputs) {
  const tenantStore = useTenantStore();
  const { $i18n } = useApp();
  const legalTexts = useCheckoutLegalTexts();

  // Purchase bounds are the store's settings, as Django resolves them. A
  // bound that could not be read is left to Django, which validates the
  // amount anyway.
  const { values } = useStoreSettings();
  const minAmount = computed(() => giftCardAmountBound(values()?.giftCardMinAmount));
  const maxAmount = computed(() => giftCardAmountBound(values()?.giftCardMaxAmount));
  const validityDays = computed(() => giftCardValidityDays(values()?.giftCardValidityDays));

  // Which processors the store offers comes from its pay-way list, so a
  // merchant who disables a provider hides it here too.
  const { data: payWays } = useLazyAsyncData(
    'gift-cards:pay-ways',
    () =>
      $api<Pagination<PayWay>>('/api/pay-way', {
        method: 'GET',
        headers: useRequestHeaders(),
      }).catch(() => null),
    { default: () => null },
  );
  const availableProviders = computed(() => {
    const codes = new Set(
      (payWays()?.results ?? [])
        .filter((payWay) => payWay.settlement === 'online' && payWay.active)
        .map((payWay) => payWay.providerCode ?? ''),
    );
    if (!tenantStore.stripePublishableKey()) {
      codes.delete(zPaymentProviderEnum.enum.stripe);
    }
    return GIFT_CARD_PROVIDERS.filter((code) => codes.has(code));
  });
  // The shopper's pick, kept only while the store still offers it: until then
  // (and after the processor they chose is switched off) the first is chosen.
  // Derived, not copied from the list by a watcher, which a server render
  // never runs once the list has been read.
  const pickedProvider = signal<PaymentProviderEnum | undefined>(undefined);
  const selectedProvider = writableComputed<PaymentProviderEnum | undefined>({
    get: () =>
      pickedProvider() && availableProviders().includes(pickedProvider()!)
        ? pickedProvider()!
        : availableProviders()[0],
    set: (provider) => {
      pickedProvider.set(provider);
    },
  });

  const step = signal<'form' | 'payment' | 'success'>('form');
  const submitting = signal(false);
  const purchaseError = signal<string | null>(null);
  // The page alone knows of a purchase that waits for its payment.
  usePageHold().holdWhile(() => submitting() || step() === 'payment');
  const clientSecret = signal<string | null>(null);
  const purchasedAmount = signal(0);
  const recipientEmailDisplay = signal('');

  /**
   * The version of each legal text a purchase in `language` names, or `null`
   * when none may start, which `purchaseError` then says.
   */
  const readLegalDocuments = async (language: string): Promise<ShownLegalDocumentRequest[] | null> => {
    try {
      const legal = await legalTexts.versionsFor(language);
      if (legal.outcome === 'shown') return legal.documents;
      if (legal.outcome === 'unavailable') {
        log.error({ action: 'giftcard:legalTextUnavailable', document: legal.document, locale: language });
      }
      purchaseError.set(t(legal.outcome === 'changed' ? 'errors.legal_changed' : 'errors.legal_unavailable'));
    } catch (error) {
      log.error({ action: 'giftcard:legalTextsUnread', error });
      purchaseError.set(describeApiError(error, { fallback: t('errors.legal_unread') }).description);
    }
    return null;
  };

  /** Why Django did not start the purchase; a refused legal text is read again for the next try. */
  const describeRefusal = (error: unknown): string => {
    const refusal = legalTextRefusalOf(apiErrorBodyOf(error));
    if (refusal?.outcome === 'changed') {
      void legalTexts.refusedAsChanged(refusal.documents);
      return t('errors.legal_changed');
    }
    if (refusal?.outcome === 'unavailable') {
      legalTexts.refusedAsUnavailable(refusal.documents);
      return t('errors.legal_unavailable');
    }
    return describeApiError(error, { fallback: t('errors.purchase_failed'), opensPayment: true }).description;
  };

  const startPurchase = async () => {
    if (submitting()) return;
    if (!selectedProvider()) {
      purchaseError.set(t('errors.no_provider'));
      return;
    }
    purchaseError.set(null);
    submitting.set(true);
    // What the button said when it was pressed, and the language of the texts
    // beside it: read before any wait, during which the page can change.
    const language = $i18n.locale();
    const purchase = {
      amount: form.amount,
      buyerEmail: form.buyerEmail,
      recipientEmail: form.recipientEmail,
      recipientName: form.recipientName || undefined,
      senderName: form.senderName || undefined,
      message: form.message || undefined,
      deliverAt: toValue(deliverAt),
      paymentProvider: selectedProvider()!,
    };
    try {
      const legalDocuments = await readLegalDocuments(language);
      if (!legalDocuments) return;

      const response = await $api<{
        purchaseUuid: string;
        provider: string;
        clientSecret?: string;
        paymentIntentId?: string;
        checkoutUrl?: string;
        amount: string | number;
        currency: string;
      }>('/api/giftcard/purchase', {
        method: 'POST',
        headers: { 'X-Language': language },
        body: { ...purchase, legalDocuments },
      });

      // Viva Smart Checkout is a hosted redirect — the buyer pays on
      // Viva's page and returns via /checkout/viva-return, which lands
      // on /gift-cards/success for status polling.
      if (response.checkoutUrl) {
        window.location.assign(response.checkoutUrl);
        return;
      }

      clientSecret.set(response.clientSecret ?? null);
      purchasedAmount.set(Number(response.amount));
      recipientEmailDisplay.set(purchase.recipientEmail);
      step.set('payment');
    } catch (error) {
      purchaseError.set(describeRefusal(error));
    } finally {
      submitting.set(false);
    }
  };

  // ── Stripe card confirmation ──────
  const stripe = signal<Stripe | null>(null);
  const elements = signal<StripeElements | null>(null);
  const cardElement = signal<StripeCardElement | null>(null);
  /** The element the card field mounts into (`ref="cardElementRef"`). */
  const cardElementRef = signal<HTMLElement | undefined>(undefined);
  const isCardComplete = signal(false);
  const cardError = signal('');
  const paying = signal(false);

  const initializeStripe = async () => {
    if (!cardElementRef() || stripe()) return;
    try {
      const { onLoaded } = useScriptStripe();
      onLoaded(({ Stripe }) => {
        try {
          stripe.set(Stripe(tenantStore.stripePublishableKey()));
          elements.set(stripe()!.elements());
          cardElement.set(
            elements()!.create('card', {
              style: { base: { fontSize: '16px' } },
            }),
          );
          cardElement()!.mount(cardElementRef()!);
          cardElement()!.on('change', (event) => {
            isCardComplete.set(event.complete);
            cardError.set(event.error ? event.error.message : '');
          });
        } catch (err) {
          log.error({ action: 'giftcard:stripeInit', error: err });
          cardError.set(t('errors.stripe_init'));
        }
      });
    } catch (err) {
      log.error({ action: 'giftcard:stripeSetup', error: err });
      cardError.set(t('errors.stripe_init'));
    }
  };

  watch(cardElementRef, (newRef) => {
    if (newRef && !stripe()) {
      nextRender(() => initializeStripe());
    }
  });

  const confirmPayment = async () => {
    if (!stripe() || !cardElement() || !clientSecret()) return;
    paying.set(true);
    cardError.set('');
    try {
      const result = await stripe()!.confirmCardPayment(clientSecret()!, {
        payment_method: {
          card: cardElement()!,
          billing_details: {
            name: form.senderName || undefined,
            email: form.buyerEmail,
          },
        },
      });
      if (result.error) {
        cardError.set(result.error.message || t('errors.payment_failed'));
        return;
      }
      step.set('success');
      onPaid();
    } catch (error) {
      log.error({ action: 'giftcard:confirmPayment', error });
      cardError.set(t('errors.payment_failed'));
    } finally {
      paying.set(false);
    }
  };

  return {
    minAmount,
    maxAmount,
    validityDays,
    availableProviders,
    selectedProvider,
    step,
    submitting,
    purchaseError,
    /** The legal texts that changed since the buyer was shown them, for the terms notice. */
    legalTextsChanged: legalTexts.changed,
    purchasedAmount,
    recipientEmailDisplay,
    startPurchase,
    cardElementRef,
    isCardComplete,
    cardError,
    paying,
    confirmPayment,
  };
}
