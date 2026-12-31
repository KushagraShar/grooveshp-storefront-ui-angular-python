import { Component, computed, input, model, output, viewChild } from '@angular/core';
import { onMounted, setup } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import type { FormError } from '@ui/core/form-field';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import type { FormSchema } from '@ui/form/form-validation';
import { UiInput } from '@ui/input/input';
import { UiSelect } from '@ui/select/select';
import { UiSeparator } from '@ui/separator/separator';
import { UiTextarea } from '@ui/textarea/textarea';
import type { UserAddressDetail } from '@shared/openapi/types.gen';
import { FormPhoneInput } from '@app/components/form/phone-input';
import { MarketingOptOut } from '@app/components/marketing-opt-out';
import { useCheckoutReminder } from '@app/composables/use-checkout-reminder';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useSavedAddressErrors } from '@app/composables/use-saved-address-errors';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { CHECKOUT_STEP, CHECKOUT_STEP_FORM_ID, SAVED_ADDRESS_FIELDS } from '@app/utils/checkout-order';
import { CheckoutReminderOptIn } from './reminder-opt-in';
import { CheckoutSavedAddresses } from './saved-addresses';
import { MESSAGES } from './step-personal-info.i18n';

const CARD = 'flex flex-col gap-5 rounded-[1.25rem] bg-default p-5 ring ring-default sm:p-6';

const HEADING = 'font-display text-[1.375rem] font-bold text-highlighted';

@Component({
  selector: 'app-checkout-step-personal-info',
  imports: [
    CheckoutReminderOptIn,
    CheckoutSavedAddresses,
    FormPhoneInput,
    MarketingOptOut,
    UiForm,
    UiFormField,
    UiInput,
    UiSelect,
    UiSeparator,
    UiTextarea,
  ],
  host: { 'data-host': '' },
  templateUrl: './step-personal-info.html',
})
export class CheckoutStepPersonalInfo {
  readonly schema = input.required<FormSchema>();
  readonly countryOptions = input.required<Array<{ label: string; value: string }>>();
  readonly savedAddresses = input<UserAddressDetail[]>();
  readonly selectedSavedAddressId = input<number | null>();

  /** Saved addresses that fail checkout's rules, marked in the picker. */
  readonly addressIdsNeedingUpdate = input<number[]>();

  /**
   * ``saved`` = shopper picked a saved address (personal info + address
   * form sections collapse into the card summary); ``new`` = shopper is
   * typing a fresh address so the full form stays visible.
   */
  readonly mode = input<'saved' | 'new'>();

  /**
   * Django's field errors from a rejected order, shown under their
   * inputs through ``ui-form``'s ``setErrors``.
   */
  readonly serverErrors = input<FormError[]>();

  readonly formState = model.required<CheckoutFormState>();

  readonly next = output<void>();
  readonly selectSavedAddress = output<number>();
  readonly useNewAddress = output<void>();
  readonly editAddress = output<void>();

  protected readonly CHECKOUT_STEP_FORM_ID = CHECKOUT_STEP_FORM_ID;
  protected readonly CHECKOUT_STEP = CHECKOUT_STEP;
  protected readonly CARD = CARD;
  protected readonly HEADING = HEADING;

  private readonly formRef = viewChild<UiForm>('formRefRef');
  protected readonly i18n = useStoreI18n('components/Checkout/StepPersonalInfo', MESSAGES);
  protected readonly hasSavedAddresses = computed(() => (this.savedAddresses()?.length ?? 0) > 0);
  protected readonly isSavedMode = computed(() => this.mode() === 'saved');

  protected readonly vm = setup(() => {
    const reminder = useCheckoutReminder();
    // The page is live HTML before it hydrates: what the shopper or their browser
    // filled in by then stays. An email kept is one committed: the reminder's
    // consent, still ticked from before a reload, was given for another address.
    useKeepTypedBeforeHydration(this.formState(), ({ email }) => {
      if (email !== undefined) reminder.commit(email);
    });
    return { reminder };
  });

  // Errors on the fields the ``saved`` mode does not render open them first.
  protected readonly savedAddressErrors = useSavedAddressErrors({
    form: this.formRef,
    isSavedMode: this.isSavedMode,
    openFields: () => this.editAddress.emit(),
  });

  // The step mounts after a rejected order sends the shopper back here,
  // so apply on mount as well as on change.
  private readonly applyServerErrors = () => this.savedAddressErrors.showServerErrors(this.serverErrors());

  // A picked address that fails checkout's rules opens in the form with
  // its card still picked (``validateAppliedAddress``): mark what is wrong
  // on its fields rather than wait for «Continue». Django's own messages,
  // when an order came back rejected, are the ones to show: validating
  // those fields again would replace them.
  private readonly editingSavedAddress = computed(() => !this.isSavedMode() && this.selectedSavedAddressId() != null);

  constructor() {
    onMounted(this.applyServerErrors);
    watch(() => this.serverErrors(), this.applyServerErrors);
    onMounted(() => this.markSavedAddressErrors());
    watch(this.editingSavedAddress, () => this.markSavedAddressErrors(), { flush: 'post' });
  }

  protected onSelectSaved(id: number) {
    this.selectSavedAddress.emit(id);
  }

  protected onUseNew() {
    this.useNewAddress.emit();
  }

  private async markSavedAddressErrors() {
    if (!this.editingSavedAddress() || this.serverErrors()?.length) return;
    await this.formRef()?.validate({ name: [...SAVED_ADDRESS_FIELDS], silent: true });
  }
}
