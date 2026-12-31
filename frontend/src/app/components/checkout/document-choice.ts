import { Component, computed, model } from '@angular/core';
import { useId } from '@core/id';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { UiRadioGroup } from '@ui/radio-group/radio-group';
import { zOrderCreateDocumentType } from '@shared/openapi/zod.gen';
import { FormStreetInput } from '@app/components/form/street-input';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { billingSharesDelivery, setDocumentType } from '@app/utils/checkout-order';
import { MESSAGES } from './document-choice.i18n';

@Component({
  selector: 'app-checkout-document-choice',
  imports: [FormStreetInput, UiCheckbox, UiFormField, UiInput, UiRadioGroup],
  host: { 'data-host': '' },
  templateUrl: './document-choice.html',
})
export class CheckoutDocumentChoice {
  /**
   * Receipt or invoice, on the delivery step: an invoice's address may be
   * the delivery address only for a home delivery (``billingSharesDelivery``).
   * Shown when the store issues invoices (the ``b2bInvoicing`` feature).
   */
  readonly formState = model.required<CheckoutFormState>();

  protected readonly billingSharesDelivery = billingSharesDelivery;

  protected readonly i18n = useStoreI18n('components/Checkout/DocumentChoice', MESSAGES);
  protected readonly headingId = useId();

  protected readonly documentItems = computed(() => [
    {
      value: 'RECEIPT',
      label: this.i18n.t('document.receipt.title'),
      description: this.i18n.t('document.receipt.description'),
    },
    {
      value: 'INVOICE',
      label: this.i18n.t('document.invoice.title'),
      description: this.i18n.t('document.invoice.description'),
    },
  ]);

  // Receipt or invoice; a receipt wipes the billing fields (setDocumentType).
  protected chooseDocument(value: unknown) {
    setDocumentType(this.formState(), zOrderCreateDocumentType.parse(value));
  }
}
