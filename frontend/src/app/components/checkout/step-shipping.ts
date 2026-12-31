import { booleanAttribute, Component, computed, input, model, output, viewChild } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useId } from '@core/id';
import { onMounted, setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import type { FormError } from '@ui/core/form-field';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSchema } from '@ui/form/form-validation';
import { UiIcon } from '@ui/icon/icon';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import type { Country, QuoteShippingOption, ShippingOption } from '@shared/openapi/types.gen';
import type { ShippingOverWeight } from '@shared/shipping/index';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useCheckoutShippingStep } from '@app/composables/use-checkout-shipping-step';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID, DELIVERY_ADDRESS_FIELDS } from '@app/utils/checkout-order';
import { CheckoutDeliveryAddress } from './delivery-address';
import { CheckoutDocumentChoice } from './document-choice';
import { CheckoutSelectedGenericLocker } from './selected-generic-locker';
import { MESSAGES } from './step-shipping.i18n';

const CARD = 'flex flex-col gap-5 rounded-[1.25rem] bg-default p-5 ring ring-default sm:p-6';

const HEADING = 'font-display text-[1.375rem] font-bold text-highlighted';

@Component({
  selector: 'app-checkout-step-shipping',
  imports: [
    CheckoutDeliveryAddress,
    CheckoutDocumentChoice,
    CheckoutSelectedGenericLocker,
    ImgWithFallback,
    UiAlert,
    UiBadge,
    UiForm,
    UiFormField,
    UiIcon,
    UiRadioGroup,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './step-shipping.html',
})
export class CheckoutStepShipping {
  readonly schema = input.required<FormSchema>();

  // Live, priority-sorted carrier options from
  // ``/api/v1/shipping/options``; the cards follow their order
  // (``useCheckoutShippingStep``).
  readonly apiOptions = input.required<ShippingOption[]>();

  /**
   * The checkout quote's ``shippingOptions``: what each delivery costs
   * this cart, the only price a card states (``useCheckoutShippingStep``).
   */
  readonly quotedOptions = input.required<readonly QuoteShippingOption[] | null>();

  /** A new quote is on its way: the locker picker waits for its size. */
  readonly quotePending = input(false, { transform: booleanAttribute });

  /**
   * Set when the live ``/api/v1/shipping/options`` fetch failed.
   * There is no local flat-rate fallback price anymore, so the whole
   * step renders a retry prompt instead of a picker with no prices.
   */
  readonly optionsError = input(false, { transform: booleanAttribute });

  /**
   * Set when the cart is over the weight cap of EVERY method offered
   * (``useCheckoutForm``'s ``shippingOverWeight``). Every card is then
   * disabled, so the step says why once, above them.
   */
  readonly overWeight = input<ShippingOverWeight | null>();

  readonly regionOptions = input.required<Array<{ label: string; value: string }>>();

  /** Asks for the regions again; set only while they could not be read. */
  readonly retryRegions = input<() => Promise<void>>();

  /** The selected country's ``postalCodeExample``, the postcode placeholder. */
  readonly postcodeExample = input<string>();

  /** The ``Country`` row of ``formState.country``: whether a region applies. */
  readonly selectedCountry = input<Country | null>();

  /** Whether the store has an ACS contract (the address suggestion). */
  readonly acsEnabled = input.required<boolean>();

  /** The store's ``b2bInvoicing`` feature: whether an invoice is offered. */
  readonly b2bInvoicingEnabled = input.required<boolean>();

  /** ``saved``: the address came from the shopper's address book. */
  readonly mode = input<'saved' | 'new'>();

  /** The picked saved address, whose fields this step marks if they fail. */
  readonly selectedSavedAddressId = input<number | null>();

  /**
   * Django's field errors from a rejected order (the address, the pickup
   * point, the invoice), shown under their inputs through ``setErrors``.
   */
  readonly serverErrors = input<FormError[]>();

  readonly formState = model.required<CheckoutFormState>();

  readonly next = output<void>();
  readonly back = output<void>();
  readonly retryOptions = output<void>();

  protected readonly CHECKOUT_STEP_FORM_ID = CHECKOUT_STEP_FORM_ID;
  protected readonly CHECKOUT_STEP = CHECKOUT_STEP;
  protected readonly CARD = CARD;
  protected readonly HEADING = HEADING;

  private readonly formRef = viewChild<UiForm>('formRefRef');

  protected readonly vm = setup(() => {
    const { t, n } = useStoreI18n('components/Checkout/StepShipping', MESSAGES);
    const headingId = useId();
    const localePath = useLocalePath();
    const {
      shippingOptions,
      activeCarrier,
      lockerCompartmentSize,
      lockerSizePending,
      freeDeliveryApplied,
      pickerOpen,
      onFormSubmit,
      onFormError,
    } = useCheckoutShippingStep({
      formState: this.formState,
      apiOptions: () => this.apiOptions(),
      quotedOptions: () => this.quotedOptions(),
      quotePending: () => this.quotePending(),
      form: this.formRef,
      next: () => this.next.emit(),
    });
    const homeDelivery = computed(() => this.formState().shippingMethod === 'home_delivery');
    // The step mounts after a rejected order sends the shopper back here,
    // so apply on mount as well as on change.
    const applyServerErrors = () => {
      if (this.serverErrors()?.length) this.formRef()?.setErrors(this.serverErrors()!);
    };
    onMounted(applyServerErrors);
    watch(() => this.serverErrors(), applyServerErrors);
    // A picked saved address the delivery rules refuse (saved before a rule
    // existed): mark its fields on arrival rather than wait for «Continue».
    // Django's own messages, when an order came back rejected, are the ones
    // to show: validating those fields again would replace them.
    const markSavedAddressErrors = async () => {
      if (!homeDelivery() || this.selectedSavedAddressId() == null || this.serverErrors()?.length) return;
      await this.formRef()?.validate({ name: [...DELIVERY_ADDRESS_FIELDS], silent: true });
    };
    onMounted(markSavedAddressErrors);
    watch(homeDelivery, markSavedAddressErrors, { flush: 'post' });
    /**
     * A business-day estimate as copy. Django allows 0 (dispatch the same
     * day), so the ends are not always a plain "N–M": 0–0 is "same business
     * day", and a range starting at 0 is "up to M" (a "0–2 days" reads as
     * a typo).
     */
    function estimateText({ min, max }: { min: number; max: number }): string {
      if (max === 0) return t('estimate_same_day');
      if (min === 0) return t('estimate_up_to', { count: max }, max);
      if (min === max) return t('estimate_days', { count: max }, max);
      return t('estimate_range', { min, max });
    }
    return {
      t,
      n,
      headingId,
      localePath,
      shippingOptions,
      activeCarrier,
      lockerCompartmentSize,
      lockerSizePending,
      freeDeliveryApplied,
      pickerOpen,
      onFormSubmit,
      onFormError,
      homeDelivery,
      estimateText,
    };
  });
}
