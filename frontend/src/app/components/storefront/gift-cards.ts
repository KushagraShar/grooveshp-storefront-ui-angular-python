import { Component, computed, input, signal, viewChild } from '@angular/core';
import { parseDate, today } from '@internationalized/date';
import * as z from 'zod';
import { useApp } from '@core/app-context';
import { ContextNode } from '@core/context';
import { useSeoMeta } from '@core/head';
import { asyncSetup, nextRender } from '@core/lifecycle';
import { reactiveState, watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiIcon } from '@ui/icon/icon';
import { UiInputNumber } from '@ui/input-number/input-number';
import { UiInput } from '@ui/input/input';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiTextarea } from '@ui/textarea/textarea';
import { useToast } from '@ui/toast/use-toast';
import { SHOP_TIME_ZONE } from '@shared/constants/shop-time';
import { shopDay } from '@shared/utils/shop-day';
import { CheckoutTermsNotice } from '@app/components/checkout/terms-notice';
import { GiftCardBalanceCheck } from '@app/components/gift-card/balance-check';
import { GiftCardPreview } from '@app/components/gift-card/preview';
import { PageBreadcrumb } from '@app/components/page/breadcrumb';
import { PageTrail } from '@app/components/page/trail';
import { ShopTime } from '@app/components/shop-time';
import { Steps } from '@app/components/steps';
import { useBuilderPage } from '@app/composables/use-builder-page';
import { useGiftCardPurchase } from '@app/composables/use-gift-card-purchase';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useShopDate } from '@app/composables/use-shop-date';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { StorefrontAnchoredPage } from './anchored-page';
import { MESSAGES } from './gift-cards.i18n';

// ── The wizard: Amount → Recipient → Payment ────────────────────────
type WizardStep = 'amount' | 'recipient' | 'payment';

// The fields each step asks for, so Continue validates only those.
const STEP_FIELDS: Record<WizardStep, string[]> = {
  amount: ['amount'],
  recipient: ['buyerEmail', 'recipientEmail', 'recipientName', 'senderName', 'message', 'deliverDate'],
  payment: [],
};

const SUGGESTED_AMOUNTS = [25, 50, 100];

// One radio card per suggested amount, then "Other" for a typed one.
const OTHER = 'other';

// A card's validity runs from its purchase, and Django refuses a delivery
// later than one day before it ends (`gift_card_delivery_after_expiry`),
// counted in days of 24 hours. No bound for a card that never expires, nor
// when the setting could not be read: Django checks the date anyway.
const DAY_MS = 24 * 60 * 60 * 1000;

const STEP_ORDER: WizardStep[] = ['amount', 'recipient', 'payment'];

/** The compact strip of the steps. */
const STEPS_UI = {
  header: 'flex-wrap items-center gap-x-3 gap-y-2',
  item: `
    flex w-auto flex-row items-center gap-2 text-start
    after:h-px after:w-6 after:bg-accented after:content-['']
    last:after:hidden
  `,
  container: 'flex-none',
  separator: 'hidden',
  wrapper: 'mt-0',
  title: 'text-sm',
};

@Component({
  selector: 'app-storefront-gift-cards',
  imports: [
    CheckoutTermsNotice,
    GiftCardBalanceCheck,
    GiftCardPreview,
    PageBreadcrumb,
    PageTrail,
    ShopTime,
    Steps,
    StorefrontAnchoredPage,
    UiAttrs,
    UiButton,
    UiContainer,
    UiForm,
    UiFormField,
    UiIcon,
    UiInput,
    UiInputNumber,
    UiPrimitive,
    UiRadioGroup,
    UiSlot,
    UiTextarea,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './gift-cards.html',
})
export class StorefrontGiftCards {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly OTHER = OTHER;
  protected readonly STEPS_UI = STEPS_UI;

  private readonly formRef = viewChild<UiForm>('formRefRef');

  protected readonly state = asyncSetup(async () => {
    const { t, n, locale } = useStoreI18n('components/Storefront/GiftCards', MESSAGES);
    const { formatDate } = useShopDate();
    const { $i18n } = useApp();
    const toast = useToast();
    const { user } = useUserSession();
    useSeoMeta({
      title: () => t('title'),
      description: () => t('description'),
    });
    const breadcrumb = computed(() => [{ label: t('title') }]);
    const formState = reactiveState({
      amount: 50 as number | undefined,
      buyerEmail: user()?.email ?? '',
      recipientEmail: '',
      recipientName: '',
      senderName: '',
      message: '',
      deliverDate: '',
    });
    useKeepTypedBeforeHydration(formState);
    const {
      minAmount,
      maxAmount,
      validityDays,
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
      deliverAt: () => deliverAt(),
      onPaid: () =>
        toast.add({
          title: t('success.title'),
          color: 'success',
          icon: 'i-lucide-gift',
        }),
    });
    const providerOptions = computed(() =>
      availableProviders().map((code) => ({
        label: t(`providers.${code}`),
        description: t(`providers.${code}_hint`),
        value: code,
      })),
    );
    // Value props beside the card. Every claim is a real property of the
    // feature: email delivery (instantly or on a chosen date — the
    // purchase's `deliverAt`) and ledger-based partial redemption across
    // orders, and — only when the store sets one — how long a card lasts.
    const benefits = computed<{ icon: string; title: string; description?: string }[]>(() => [
      {
        icon: 'i-lucide-gift',
        title: t('benefits.delivery.title'),
        description: t('benefits.delivery.description'),
      },
      {
        icon: 'i-lucide-refresh-cw',
        title: t('benefits.balance.title'),
        description: t('benefits.balance.description'),
      },
      ...(validityDays()
        ? [
            {
              icon: 'i-lucide-clock',
              title: t('benefits.validity', { days: n(validityDays()!) }, validityDays()!),
            },
          ]
        : []),
    ]);
    const wizard = signal<WizardStep>('amount');
    const steps = computed(() => [
      { number: 1, title: t('steps.amount'), value: 'amount' },
      { number: 2, title: t('steps.recipient'), value: 'recipient' },
      { number: 3, title: t('steps.payment'), value: 'payment' },
    ]);
    const suggestedAmounts = computed(() =>
      SUGGESTED_AMOUNTS.filter(
        (amount) =>
          (minAmount() === null || amount >= minAmount()!) && (maxAmount() === null || amount <= maxAmount()!),
      ),
    );
    const amountChoice = signal<string>(suggestedAmounts().includes(50) ? '50' : OTHER);
    const amountItems = computed(() => [
      ...suggestedAmounts().map((amount) => ({
        // Whole denominations, as the card itself prints them ("50 €").
        label: $i18n.n(amount, { key: 'currency', minimumFractionDigits: 0 }),
        value: String(amount),
      })),
      { label: t('fields.amount_other'), value: OTHER },
    ]);
    // "Send on a date" is the purchase's `deliverAt`; "Now" leaves it out
    // and Django delivers right after payment.
    const sendMode = signal<'now' | 'date'>('now');
    // Every day here is the shop's (`SHOP_TIME_ZONE`), as the emails and Django's
    // own check are dated, wherever the buyer is.
    // A scheduled card goes out from tomorrow; "Now" covers today.
    const minDeliverDate = computed(() => today(SHOP_TIME_ZONE).add({ days: 1 }).toString());
    const maxDeliverDate = computed(() =>
      validityDays() === null ? undefined : shopDay(Date.now() + (validityDays()! - 1) * DAY_MS),
    );
    const sendItems = computed(() => [
      { label: t('fields.send_now'), value: 'now' as const, icon: 'i-lucide-send' },
      {
        label: t('fields.send_date'),
        value: 'date' as const,
        icon: 'i-lucide-calendar',
        // A card valid for a single day has no later day to go out on.
        disabled: maxDeliverDate() !== undefined && maxDeliverDate()! < minDeliverDate(),
      },
    ]);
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
      z
        .object({
          amount: amountSchema(),
          buyerEmail: z.string({ error: t('validation.required') }).email({ error: t('validation.email') }),
          recipientEmail: z.string({ error: t('validation.required') }).email({ error: t('validation.email') }),
          recipientName: z.string().max(255).optional(),
          senderName: z.string().max(255).optional(),
          message: z
            .string()
            .max(2000, { error: t('validation.message_max') })
            .optional(),
          deliverDate: z.string().optional(),
        })
        .refine(
          (state) =>
            sendMode() !== 'date' || (state.deliverDate !== undefined && state.deliverDate >= minDeliverDate()),
          { error: t('validation.date_required'), path: ['deliverDate'] },
        )
        .refine(
          (state) =>
            sendMode() !== 'date' ||
            !state.deliverDate ||
            maxDeliverDate() === undefined ||
            state.deliverDate <= maxDeliverDate()!,
          {
            error: () =>
              t('validation.date_max', {
                date: formatDate(parseDate(maxDeliverDate()!).toDate(SHOP_TIME_ZONE), { dateStyle: 'long' }),
              }),
            path: ['deliverDate'],
          },
        ),
    );
    // The amount cards write the amount; "Other" leaves the typed one.
    watch(amountChoice, (choice) => {
      if (choice !== OTHER) formState.amount = Number(choice);
    });
    // Midnight of the chosen day in the shop: the scheduled sweep delivers
    // it on that day without the form promising an hour.
    const deliverAt = computed(() =>
      sendMode() === 'date' && formState.deliverDate
        ? parseDate(formState.deliverDate).toDate(SHOP_TIME_ZONE).toISOString()
        : undefined,
    );
    function stepHasIssues(target: WizardStep) {
      const fields = STEP_FIELDS[target];
      const issues = purchaseSchema().safeParse(formState).error?.issues ?? [];
      return issues.some((issue) => fields.includes(String(issue.path[0])));
    }
    // The first step before `end` that is not fit to leave, so a jump past it
    // (the stepper's, or Pay's) lands on it instead.
    const firstUnfitStep = (end: number) => STEP_ORDER.slice(0, end).find(stepHasIssues);
    // Show a step and let its fields say what is wrong.
    const showStep = async (target: WizardStep) => {
      wizard.set(target);
      await nextRender();
      try {
        await this.formRef()?.validate({ name: STEP_FIELDS[target] });
      } catch {
        // `ui-form` has put the messages on the fields.
      }
    };
    const goTo = async (target: WizardStep) => {
      if (STEP_ORDER.indexOf(target) > STEP_ORDER.indexOf(wizard())) {
        // Going forward asks for what every step it passes needs, the one on
        // screen first so its own fields show their messages. The payment step
        // is only reachable through here, so what it sends has been checked.
        try {
          await this.formRef()?.validate({ name: STEP_FIELDS[wizard()] });
        } catch {
          return;
        }
        const unfit = firstUnfitStep(STEP_ORDER.indexOf(target));
        if (unfit) {
          await showStep(unfit);
          return;
        }
      }
      wizard.set(target);
    };
    const { page, sections } = await useBuilderPage('gift-cards');
    /** A step the shopper picked in the strip. */
    const onStepChosen = (value: string | number | undefined) => {
      const target = STEP_ORDER.find((step) => step === value);
      if (target) void goTo(target);
    };
    return {
      t,
      locale,
      $i18n,
      breadcrumb,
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
      wizard,
      steps,
      amountChoice,
      amountItems,
      sendMode,
      minDeliverDate,
      maxDeliverDate,
      sendItems,
      purchaseSchema,
      deliverAt,
      goTo,
      page,
      sections,
      onStepChosen,
    };
  });
}
