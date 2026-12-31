import { Component, input, viewChild } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiSelect } from '@ui/select/select';
import { UiTextarea } from '@ui/textarea/textarea';
import { FormPhoneInput } from '@app/components/form/phone-input';
import { FormPicker } from '@app/components/form/picker';
import { FormStreetInput } from '@app/components/form/street-input';
import { RegionPicker } from '@app/components/region-picker';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useAddressForm } from '@app/composables/use-address-form';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useUserAddress } from '@app/composables/use-user-address';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './address-edit.i18n';

@Component({
  selector: 'app-webside-storefront-account-address-edit',
  imports: [
    FormPhoneInput,
    FormPicker,
    FormStreetInput,
    RegionPicker,
    UiBadge,
    UiButton,
    UiCard,
    UiForm,
    UiFormField,
    UiInput,
    UiSelect,
    UiSlot,
    UiTextarea,
    WebsideAccountAreaPageWrapper,
    WebsidePageTitle,
  ],
  host: { 'data-host': '' },
  templateUrl: './address-edit.html',
})
export class WebsideStorefrontAccountAddressEdit {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly cx = cx;

  private readonly form = viewChild<UiForm>('formRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Storefront/Account/AddressEdit', MESSAGES);
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    const localePath = useLocalePath();
    const { addressId, address } = await useUserAddress();
    const {
      schema,
      state,
      isSubmitting,
      phonePick,
      selectedCountry,
      countryOptions,
      shippableCountryCodes,
      regionOptions,
      retryRegions,
      floorOptions,
      locationTypeOptions,
      onSubmit,
      onSetMain,
    } = await scope(() =>
      useAddressForm({
        form: this.form,
        t,
        messages: () => ({ saved: t('success'), saveError: t('error') }),
        edit: {
          addressId,
          address: address(),
          mainMessages: () => ({ set: t('main.success'), error: t('main.error') }),
        },
      }),
    );
    return {
      t,
      localePath,
      address,
      schema,
      state,
      isSubmitting,
      phonePick,
      selectedCountry,
      countryOptions,
      shippableCountryCodes,
      regionOptions,
      retryRegions,
      floorOptions,
      locationTypeOptions,
      onSubmit,
      onSetMain,
    };
  });
}
