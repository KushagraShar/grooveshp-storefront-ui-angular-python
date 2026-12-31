import { booleanAttribute, Component, computed, input, model, output, viewChild } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { onMounted, setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { FormError } from '@ui/core/form-field';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { UiSeparator } from '@ui/separator/separator';
import type { Country, QuoteShippingOption, ShippingOption } from '@shared/openapi/types.gen';
import type { ShippingOverWeight } from '@shared/shipping/index';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { useCheckoutShippingStep } from '@app/composables/use-checkout-shipping-step';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID, DELIVERY_ADDRESS_FIELDS } from '@app/utils/checkout-order';
import { WebsideCheckoutDeliveryAddress } from './delivery-address';
import { WebsideCheckoutDocumentChoice } from './document-choice';
import { WebsideCheckoutSelectedGenericLocker } from './selected-generic-locker';
import { MESSAGES } from './step-shipping.i18n';

@Component({
  selector: 'app-webside-checkout-step-shipping',
  imports: [
    ImgWithFallback,
    UiAlert,
    UiBadge,
    UiButton,
    UiCard,
    UiForm,
    UiFormField,
    UiRadioGroup,
    UiSeparator,
    UiSlot,
    WebsideCheckoutDeliveryAddress,
    WebsideCheckoutDocumentChoice,
    WebsideCheckoutSelectedGenericLocker,
  ],
  host: { 'data-host': '' },
  templateUrl: './step-shipping.html',
})
export class WebsideCheckoutStepShipping {
  readonly schema = input.required<any>();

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

  private readonly formRef = viewChild<UiForm>('formRefRef');

  protected readonly vm = setup(() => {
    const { t, n } = useStoreI18n('components/variants/webside/Checkout/StepShipping', MESSAGES);
    const localePath = useLocalePath();
    const {
      shippingOptions,
      activeCarrier,
      lockerCompartmentSize,
      lockerSizePending,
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
    return {
      t,
      n,
      localePath,
      shippingOptions,
      activeCarrier,
      lockerCompartmentSize,
      lockerSizePending,
      pickerOpen,
      onFormSubmit,
      onFormError,
      homeDelivery,
    };
  });
}
