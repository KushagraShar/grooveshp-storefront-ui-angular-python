import { Component, computed, input, model, output, signal } from '@angular/core';
import { watch } from '@core/reactivity';
import { trustedHtml } from '@core/trusted-html';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiCollapsible } from '@ui/collapsible/collapsible';
import { UiSlot } from '@ui/core/slot';
import { styleText } from '@ui/core/style-text';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import type { EmbeddedVideo } from '@shared/openapi/types.gen';
import { hasVisibleContent } from '@shared/utils/translations';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useHtmlContent } from '@app/composables/use-html-content';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID } from '@app/utils/checkout-order';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './step-payment.i18n';

@Component({
  selector: 'app-webside-checkout-step-payment',
  imports: [ImgWithFallback, UiButton, UiCard, UiCollapsible, UiForm, UiFormField, UiRadioGroup, UiSlot],
  host: { 'data-host': '' },
  styleUrl: './step-payment.css',
  templateUrl: './step-payment.html',
})
export class WebsideCheckoutStepPayment {
  readonly schema = input.required<any>();

  readonly payWayOptions = input.required<
    Array<{
      label: string;
      value: number;
      mainImagePath?: string;
      isOnlinePayment?: boolean;
      /** Operator-authored TinyMCE HTML from Django admin. */
      description?: string;
      instructions?: string;
      /** What Django knows of the videos in the pay way's texts. */
      embeddedVideos: readonly EmbeddedVideo[];
      /** "Free above X" — only set while the fee is actually charged. */
      freeThresholdHint?: string;
    }>
  >();

  readonly formState = model.required<CheckoutFormState>();

  readonly submitted = output<void>();
  readonly back = output<void>();

  protected readonly styleText = styleText;
  protected readonly trustedHtml = trustedHtml;
  protected readonly CHECKOUT_STEP_FORM_ID = CHECKOUT_STEP_FORM_ID;
  protected readonly CHECKOUT_STEP = CHECKOUT_STEP;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/variants/webside/Checkout/StepPayment', MESSAGES);

  // Instructions belong to ONE method — the chosen one — so they render
  // once below the group rather than inside every card. Keeping them out
  // of the radio list also keeps them out of its `overflow-y-auto`
  // container, where an expanding block fights the scroll position.
  private readonly selectedPayWay = computed(() =>
    this.payWayOptions().find((option) => option.value === this.formState().payWay),
  );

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
}
