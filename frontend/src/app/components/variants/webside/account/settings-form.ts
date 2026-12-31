import { Component, computed, viewChild } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiCalendar } from '@ui/calendar/calendar';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiPopover } from '@ui/popover/popover';
import { UiSelect } from '@ui/select/select';
import { SHOP_TIME_ZONE } from '@shared/constants/shop-time';
import { FormPhoneInput } from '@app/components/form/phone-input';
import { RegionPicker } from '@app/components/region-picker';
import { useSettingsForm } from '@app/composables/use-settings-form';
import { useShopDate } from '@app/composables/use-shop-date';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './settings-form.i18n';

@Component({
  selector: 'app-webside-account-settings-form',
  imports: [
    FormPhoneInput,
    RegionPicker,
    UiButton,
    UiCalendar,
    UiForm,
    UiFormField,
    UiInput,
    UiPopover,
    UiSelect,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './settings-form.html',
})
export class WebsideAccountSettingsForm {
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  private readonly form = viewChild<UiForm>('formRef');

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Account/SettingsForm', MESSAGES);
    const { formatDate } = useShopDate();
    const {
      schema,
      state,
      isSubmitting,
      phonePick,
      formCountry,
      calendarDate,
      languageOptions,
      countryOptions,
      regionOptions,
      retryRegions,
      onCountryChange,
      onSubmit,
    } = await useSettingsForm({ form: this.form, t });
    const label = computed(() => {
      return calendarDate()
        ? formatDate(calendarDate()!.toDate(SHOP_TIME_ZONE), { dateStyle: 'medium' })
        : t('form.birth_date');
    });
    return {
      t,
      schema,
      state,
      isSubmitting,
      phonePick,
      formCountry,
      calendarDate,
      languageOptions,
      countryOptions,
      regionOptions,
      retryRegions,
      onCountryChange,
      onSubmit,
      label,
    };
  });
}
