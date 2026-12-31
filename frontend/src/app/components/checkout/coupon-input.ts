import { Component } from '@angular/core';
import { useApp } from '@core/app-context';
import { UiButton } from '@ui/button/button';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiIcon } from '@ui/icon/icon';
import { UiInput } from '@ui/input/input';
import { useCouponInput } from '@app/composables/use-coupon-input';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { HIDDEN_LABEL_FIELD_UI } from '@app/utils/form-field';
import { MESSAGES } from './coupon-input.i18n';
import { CheckoutCouponPicker } from './coupon-picker';

@Component({
  selector: 'app-checkout-coupon-input',
  imports: [CheckoutCouponPicker, UiButton, UiForm, UiFormField, UiIcon, UiInput],
  host: { 'data-host': '' },
  templateUrl: './coupon-input.html',
})
export class CheckoutCouponInput {
  protected readonly HIDDEN_LABEL_FIELD_UI = HIDDEN_LABEL_FIELD_UI;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly i18n = useStoreI18n('components/Checkout/CouponInput', MESSAGES);
  protected readonly nuxtApp = useApp();
  protected readonly couponInput = useCouponInput({ t: this.i18n.t, successIcon: 'i-lucide-circle-check' });
}
