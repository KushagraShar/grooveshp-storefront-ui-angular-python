import { Component, computed, input } from '@angular/core';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { ContextNode } from '@core/context';
import { useSeoMeta } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiIcon } from '@ui/icon/icon';
import { UiInputNumber } from '@ui/input-number/input-number';
import { UiInput } from '@ui/input/input';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiTextarea } from '@ui/textarea/textarea';
import { useToast } from '@ui/toast/use-toast';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { WebsideGiftCardPaymentSummary } from '@app/components/variants/webside/gift-card/payment-summary';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useGiftCardPurchase } from '@app/composables/use-gift-card-purchase';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './gift-cards.i18n';

const SUGGESTED_AMOUNTS = [25, 50, 100];

@Component({
  selector: 'app-webside-storefront-gift-cards',
  imports: [
    StorefrontAnchoredPage,
    UiAttrs,
    UiButton,
    UiCard,
    UiContainer,
    UiForm,
    UiFormField,
    UiIcon,
    UiInput,
    UiInputNumber,
    UiRadioGroup,
    UiSlot,
    UiTextarea,
    WebsideGiftCardPaymentSummary,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './gift-cards.html',
})
export class WebsideStorefrontGiftCards {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly cx = cx;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/GiftCards', MESSAGES);
    const { $i18n } = useApp();
    const toast = useToast();
    const { user } = useUserSession();
    useSeoMeta({
      title: () => t('title'),
      description: () => t('description'),
    });
    const formState = reactiveState({
      amount: 50 as number | undefined,
      buyerEmail: user()?.email ?? '',
      recipientEmail: '',
      recipientName: '',
      senderName: '',
      message: '',
    });
    useKeepTypedBeforeHydration(formState);
    const {
      minAmount,
      maxAmount,
      availableProviders,
      selectedProvider,
      step,
      submitting,
      purchaseError,
      legalTextsChanged,
      purchasedAmount,
      recipientEmailDisplay,
      startPurchase,
      cardElementRef,
      isCardComplete,
      cardError,
      paying,
      confirmPayment,
    } = useGiftCardPurchase({
      form: formState,
      t,
      onPaid: () =>
        toast.add({
          title: t('success.title'),
          color: 'success',
          icon: 'i-heroicons-gift',
        }),
    });
    const providerOptions = computed(() =>
      availableProviders().map((code) => ({
        label: t(`providers.${code}`),
        description: t(`providers.${code}_hint`),
        value: code,
      })),
    );
    // Desktop value-prop aside. Every claim here is a real property of
    // the feature: email delivery (with optional scheduling), ledger-based
    // partial redemption across orders, and the store's own bounds, named
    // only when it states both.
    const benefits = computed(() => [
      {
        icon: 'i-heroicons-envelope',
        title: t('benefits.delivery.title'),
        description: t('benefits.delivery.description'),
      },
      {
        icon: 'i-heroicons-banknotes',
        title: t('benefits.balance.title'),
        description: t('benefits.balance.description'),
      },
      ...(minAmount() !== null && maxAmount() !== null
        ? [
            {
              icon: 'i-heroicons-adjustments-horizontal',
              title: t('benefits.amount.title'),
              description: t('benefits.amount.description', {
                min: $i18n.n(minAmount()!, 'currency'),
                max: $i18n.n(maxAmount()!, 'currency'),
              }),
            },
          ]
        : []),
    ]);
    const suggestedAmounts = computed(() =>
      SUGGESTED_AMOUNTS.filter(
        (amount) =>
          (minAmount() === null || amount >= minAmount()!) && (maxAmount() === null || amount <= maxAmount()!),
      ),
    );
    const amountSchema = computed(() => {
      let schema = z.number({ error: t('validation.amount_required') });
      if (minAmount() !== null) {
        schema = schema.min(minAmount()!, {
          error: t('validation.amount_min', { min: minAmount()! }),
        });
      }
      if (maxAmount() !== null) {
        schema = schema.max(maxAmount()!, {
          error: t('validation.amount_max', { max: maxAmount()! }),
        });
      }
      return schema;
    });
    const purchaseSchema = computed(() =>
      z.object({
        amount: amountSchema(),
        buyerEmail: z.string({ error: t('validation.required') }).email({ error: t('validation.email') }),
        recipientEmail: z.string({ error: t('validation.required') }).email({ error: t('validation.email') }),
        recipientName: z.string().max(255).optional(),
        senderName: z.string().max(255).optional(),
        message: z
          .string()
          .max(2000, { error: t('validation.message_max') })
          .optional(),
      }),
    );
    const { page, sections } = await useBuilderPage('gift-cards');
    return {
      t,
      $i18n,
      formState,
      minAmount,
      maxAmount,
      selectedProvider,
      step,
      submitting,
      purchaseError,
      legalTextsChanged,
      purchasedAmount,
      recipientEmailDisplay,
      startPurchase,
      cardElementRef,
      isCardComplete,
      cardError,
      paying,
      confirmPayment,
      providerOptions,
      benefits,
      suggestedAmounts,
      purchaseSchema,
      page,
      sections,
    };
  });
}
