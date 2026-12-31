import { Component, model } from '@angular/core';
import { useI18n } from '@core/i18n';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiFormField } from '@ui/form-field/form-field';
import { UiInput } from '@ui/input/input';
import { FormStreetInput } from '@app/components/form/street-input';
import type { CheckoutFormState } from '@app/utils/checkout-form';
import { billingSharesDelivery, setDocumentType } from '@app/utils/checkout-order';

/**
 * Receipt or invoice, on the delivery step: an invoice's address may be
 * the delivery address only for a home delivery (``billingSharesDelivery``).
 * Shown when the store issues invoices (the ``b2bInvoicing`` feature).
 */
@Component({
  selector: 'app-webside-checkout-document-choice',
  imports: [FormStreetInput, UiCheckbox, UiFormField, UiInput],
  host: { 'data-host': '' },
  templateUrl: './document-choice.html',
})
export class WebsideCheckoutDocumentChoice {
  /**
   * Receipt or invoice, on the delivery step: an invoice's address may be
   * the delivery address only for a home delivery (``billingSharesDelivery``).
   * Shown when the store issues invoices (the ``b2bInvoicing`` feature).
   */
  readonly formState = model.required<CheckoutFormState>();

  protected readonly setDocumentType = setDocumentType;
  protected readonly billingSharesDelivery = billingSharesDelivery;

  protected readonly i18n = useI18n();
}
