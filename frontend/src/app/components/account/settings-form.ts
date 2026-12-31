import { Component, computed, signal, viewChild } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { log } from '@core/log';
import { watch } from '@core/reactivity';
import { useUserSession } from '@core/session';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiFileUpload } from '@ui/file-upload/file-upload';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInputDate } from '@ui/input-date/input-date';
import { UiInput } from '@ui/input/input';
import { UiSelect } from '@ui/select/select';
import { useToast } from '@ui/toast/use-toast';
import { FormPhoneInput } from '@app/components/form/phone-input';
import { RegionPicker } from '@app/components/region-picker';
import { onHydrated } from '@app/composables/on-hydrated';
import { useApiError } from '@app/composables/use-api-error';
import { useMediaStreamImage } from '@app/composables/use-media-stream-image';
import { useSettingsForm } from '@app/composables/use-settings-form';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { $api } from '@app/utils/api';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { displayUserName } from '@app/utils/user-name';
import { MESSAGES } from './settings-form.i18n';

const AVATAR_EXTENSIONS = ['jpg', 'jpeg', 'png'];

@Component({
  selector: 'app-account-settings-form',
  imports: [
    FormPhoneInput,
    RegionPicker,
    UiAvatar,
    UiButton,
    UiFileUpload,
    UiForm,
    UiFormField,
    UiInput,
    UiInputDate,
    UiSelect,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './settings-form.html',
})
export class AccountSettingsForm {
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  private readonly form = viewChild<UiForm>('formRef');

  protected readonly state = asyncSetup(async (scope) => {
    const { user, fetch } = useUserSession();
    const { t } = useStoreI18n('components/Account/SettingsForm', MESSAGES);
    const toast = useToast();
    const { notify } = useApiError();
    const img = useMediaStreamImage();
    const userId = user()?.id;
    // The date's parts are editable text in the server's markup, which hydration
    // draws over: they take no typing until it is done.
    const hydrated = signal(false);
    onHydrated(() => {
      hydrated.set(true);
    });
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
    const avatarSrc = computed(() => {
      const path = user()?.mainImagePath;
      return path ? img(path, { width: 144, height: 144, fit: 'cover' }, { provider: 'mediaStream' }) : undefined;
    });
    const avatarName = computed(() => displayUserName(user()));
    const avatarFile = signal<File | null>(null);
    const isAvatarBusy = signal(false);
    // The photo is its own request, never part of the profile save: the file
    // goes up as multipart, and an empty `image` clears it.
    const patchAvatar = async (image: File | '', successTitle: string) => {
      const body = new FormData();
      body.append('image', image);
      isAvatarBusy.set(true);
      try {
        await $api(`/api/user/account/${userId}`, { method: 'PATCH', body });
        await fetch();
        toast.add({ title: successTitle, color: 'success' });
      } catch (error) {
        log.error({ action: 'account:avatarUpdate', error });
        notify('settings:avatar', error, { title: t('avatar.error') });
      } finally {
        isAvatarBusy.set(false);
      }
    };
    const uploadAvatar = async (file: File) => {
      const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!AVATAR_EXTENSIONS.includes(extension)) {
        toast.add({ title: t('avatar.invalid_type'), color: 'error' });
        return;
      }
      await patchAvatar(file, t('avatar.updated'));
    };
    scope(() =>
      watch(avatarFile, async (file) => {
        if (!file) return;
        await uploadAvatar(file);
        avatarFile.set(null);
      }),
    );
    return {
      user,
      t,
      hydrated,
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
      avatarSrc,
      avatarName,
      avatarFile,
      isAvatarBusy,
      patchAvatar,
    };
  });
}
