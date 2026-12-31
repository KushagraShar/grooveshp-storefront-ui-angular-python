import { Component, computed, input, model, output, signal } from '@angular/core';
import { useId } from '@core/id';
import { watch } from '@core/reactivity';
import { trustedHtml } from '@core/trusted-html';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCollapsible } from '@ui/collapsible/collapsible';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSchema } from '@ui/form/form-validation';
import { UiIcon } from '@ui/icon/icon';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import type { ConsentSentence } from '@shared/i18n/consent-sentence';
import type { CheckoutLegalDocumentEnum, EmbeddedVideo, SettlementEnum } from '@shared/openapi/types.gen';
import { zPaymentProviderEnum } from '@shared/openapi/zod.gen';
import { hasVisibleContent } from '@shared/utils/translations';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { LegalGuaranteeReminder } from '@app/components/legal-guarantee/reminder';
import { useHtmlContent } from '@app/composables/use-html-content';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID } from '@app/utils/checkout-order';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { SETTLEMENT_ICONS } from '@app/utils/settlement-icons';
import { CheckoutConsentOptIn } from './consent-opt-in';
import { CheckoutReviewSummary } from './review-summary';
import { MESSAGES } from './step-payment.i18n';
import { CheckoutTermsNotice } from './terms-notice';

const CARD_BRANDS = ['VISA', 'MC', 'AMEX'];

const INSTRUCTIONS_TRIGGER_UI = {
  base: 'justify-between',
  trailingIcon: 'transition-transform duration-200 group-data-[state=open]:rotate-180',
};

/**
 * Checkout step 3, as the board draws it: the payment-method card (one
 * radio card per pay way), then a Review card that reads back what the
 * earlier steps chose and shows the terms notice.
 *
 * The page owns the navigation row — "Back" and the Pay / Place order
 * button sit under this step and submit its form. It validates the chosen
 * pay way with `schema` and emits `submit`; while `isSubmitting` it does
 * nothing, so a second tap on Pay cannot place a second order.
 */
@Component({
  selector: 'app-checkout-step-payment',
  imports: [
    CheckoutConsentOptIn,
    CheckoutReviewSummary,
    CheckoutTermsNotice,
    ImgWithFallback,
    LegalGuaranteeReminder,
    UiBadge,
    UiButton,
    UiCollapsible,
    UiForm,
    UiFormField,
    UiIcon,
    UiRadioGroup,
    UiSlot,
  ],
  host: { 'data-host': '' },
  styleUrl: './step-payment.css',
  templateUrl: './step-payment.html',
})
export class CheckoutStepPayment {
  readonly schema = input.required<FormSchema>();

  readonly payWayOptions = input.required<
    Array<{
      label: string;
      value: number;
      /** The pay way's own name, without the surcharge suffix `label` carries. */
      name?: string;
      /** The surcharge actually charged now (0 once waived); shown beside the name. */
      cost?: number;
      providerCode?: string;
      settlement?: SettlementEnum;
      mainImagePath?: string;
      /** Operator-authored TinyMCE HTML from Django admin. */
      description?: string;
      instructions?: string;
      /** What Django knows of the videos in the pay way's texts. */
      embeddedVideos: readonly EmbeddedVideo[];
      /** "Free above X" — only set while the fee is actually charged. */
      freeThresholdHint?: string;
    }>
  >();

  readonly isSubmitting = input.required<boolean>();

  /** The legal texts that changed since the shopper was shown them (`useCheckoutSubmit`). */
  readonly legalTextsChanged = input<readonly CheckoutLegalDocumentEnum[]>();

  /** The newsletter consent sentence, or `null` when the store cannot honour a subscription. */
  readonly newsletterConsent = input.required<ConsentSentence | null>();

  readonly formState = model.required<CheckoutFormState>();

  /** Whether the shopper ticked the newsletter box; it starts unticked. */
  readonly newsletterWanted = model.required<boolean>();

  readonly submitted = output<void>();

  protected readonly trustedHtml = trustedHtml;
  protected readonly CHECKOUT_STEP_FORM_ID = CHECKOUT_STEP_FORM_ID;
  protected readonly CHECKOUT_STEP = CHECKOUT_STEP;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly CARD_BRANDS = CARD_BRANDS;
  protected readonly INSTRUCTIONS_TRIGGER_UI = INSTRUCTIONS_TRIGGER_UI;

  protected readonly i18n = useStoreI18n('components/Checkout/StepPayment', MESSAGES);
  protected readonly paymentHeadingId = useId();
  protected readonly reviewHeadingId = useId();

  // The selected card takes the accent: a ring and the soft accent tint.
  protected readonly PAY_WAY_UI = {
    fieldset: 'flex flex-col gap-3',
    // The card's heading already says it on screen; the legend still names
    // the group for assistive tech.
    legend: 'sr-only',
    item: [
      'items-start',
      'has-data-[state=checked]:border-secondary',
      'has-data-[state=checked]:bg-(--ui-secondary-soft)',
      'has-data-[state=checked]:ring-1',
      'has-data-[state=checked]:ring-secondary',
    ].join(' '),
    wrapper: 'min-w-0 flex-1',
  };

  protected readonly items = computed(() =>
    this.payWayOptions().map((option) => ({
      ...option,
      // A pay way may have no name in this language (parler allows a blank
      // one per locale): fall back to the label rather than an empty title.
      title: option.name || option.label,
      icon: SETTLEMENT_ICONS[option.settlement ?? 'online'],
      // Every provider in Django's payment registry (the generated enum) is
      // a card processor; the other pay ways settle off-card.
      isCard: zPaymentProviderEnum.safeParse(option.providerCode).success,
      hasCost: (option.cost ?? 0) > 0,
    })),
  );

  // Instructions belong to ONE method — the chosen one — so they render
  // once below the group rather than inside every card. Keeping them out
  // of the radio list also keeps them out of its `overflow-y-auto`
  // container, where an expanding block fights the scroll position.
  private readonly selectedPayWay = computed(() =>
    this.payWayOptions().find((option) => option.value === this.formState().payWay),
  );

  // What the shopper should expect once they pay, for the methods that
  // take them somewhere. The others say nothing beyond their description.
  protected readonly finishLine = computed(() => {
    const code = this.selectedPayWay()?.providerCode;
    if (code === zPaymentProviderEnum.enum.viva_wallet) return this.i18n.t('finish.viva');
    if (code === zPaymentProviderEnum.enum.stripe) return this.i18n.t('finish.stripe_hosted');
    return '';
  });

  protected readonly htmlContent = useHtmlContent();

  protected readonly selectedInstructions = computed(() =>
    this.htmlContent.sanitize(this.selectedPayWay()?.instructions, this.selectedPayWay()?.embeddedVideos ?? []),
  );

  // Judged on the stored text: a player becomes a button or a link with no text.
  protected readonly hasInstructions = computed(() => hasVisibleContent(this.selectedPayWay()?.instructions));

  // Collapsed by default. The instructions are operator-authored HTML —
  // 500-700 characters with a numbered list for the methods that have
  // them — and rendering that expanded pushed the order summary and the
  // place-order CTA below the fold on a phone, for copy most shoppers
  // never need. A one-line trigger keeps it one tap away instead.
  protected readonly instructionsOpen = signal(false);

  constructor() {
    // Instructions belong to the SELECTED method, so a method change makes
    // whatever is on screen wrong. Collapsing on change also avoids
    // swapping the body of an open panel underneath the reader.
    watch(
      () => this.formState().payWay,
      () => {
        this.instructionsOpen.set(false);
      },
    );
  }

  // Whatever submits the form (the page's Pay button, a script's
  // `requestSubmit()`) reaches this once the pay way is valid: nothing more
  // while an order is being placed.
  protected onFormSubmit() {
    if (!this.isSubmitting()) this.submitted.emit();
  }
}
