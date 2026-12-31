import { Component, computed, input, viewChild } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { TranslatedText } from '@core/translated-text';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { AccountLoadError } from '@app/components/account/load-error';
import { AccountPageHeader } from '@app/components/account/page-header';
import { FormStreetInput } from '@app/components/form/street-input';
import { ShopTime } from '@app/components/shop-time';
import { useBusinessProfile } from '@app/composables/use-business-profile';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './business.i18n';

const STATUS_TINT = {
  APPROVED: { color: 'success', icon: 'i-lucide-circle-check' },
  PENDING: { color: 'warning', icon: 'i-lucide-clock' },
  REJECTED: { color: 'error', icon: 'i-lucide-circle-x' },
  SUSPENDED: { color: 'error', icon: 'i-lucide-ban' },
} as const;

/**
 * The shopper's wholesale (B2B) profile, as the boards draw it: where the
 * application stands, then the company details in one card. A shopper
 * with no profile yet (the API answers 404) sees the form blank and an
 * invitation to apply; any other failure says so instead.
 *
 * The VAT number shows its EU VIES check while it is the number that was
 * checked. A suspended profile is a merchant decision that self-service
 * edits cannot lift, so it gets no form. Billing country and an accounts
 * email are not part of the profile (PLAN B43).
 */
@Component({
  selector: 'app-storefront-account-business',
  imports: [
    AccountLoadError,
    AccountPageHeader,
    FormStreetInput,
    ShopTime,
    TranslatedText,
    UiAlert,
    UiAttrs,
    UiButton,
    UiForm,
    UiFormField,
    UiInput,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './business.html',
})
export class StorefrontAccountBusiness {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;
  protected readonly STATUS_TINT = STATUS_TINT;

  private readonly form = viewChild<UiForm>('formRef');

  protected readonly state = asyncSetup(async () => {
    const i18n = useStoreI18n('components/Storefront/Account/Business', MESSAGES);
    const { t, locale } = i18n;
    useHead({ title: () => t('title') });
    const {
      schema,
      state,
      profile,
      error,
      absent,
      refresh,
      isSubmitting,
      save: onSubmit,
      reset: fillFromProfile,
    } = await useBusinessProfile({ t, form: this.form });
    const statusTitle = computed(() => {
      const saved = profile();
      if (!saved) return '';
      if (saved.status === 'APPROVED' && saved.customerGroupName) {
        return t('status.APPROVED.title_group', { group: saved.customerGroupName });
      }
      return t(`status.${saved.status}.title`);
    });
    const statusDescription = computed(() => {
      const saved = profile();
      if (!saved) return '';
      if (saved.status === 'REJECTED' && saved.rejectionReason) return saved.rejectionReason;
      return t(`status.${saved.status}.description`);
    });
    /** The VIES check, only while the field still holds the number checked. */
    const vies = computed(() => {
      const saved = profile();
      if (!saved?.viesCheckedAt || state.vatId !== saved.vatId || saved.viesStatus === 'UNCHECKED') return null;
      return { status: saved.viesStatus, checkedAt: saved.viesCheckedAt };
    });
    return {
      i18n,
      t,
      locale,
      schema,
      state,
      profile,
      error,
      absent,
      refresh,
      isSubmitting,
      onSubmit,
      fillFromProfile,
      statusTitle,
      statusDescription,
      vies,
    };
  });
}
