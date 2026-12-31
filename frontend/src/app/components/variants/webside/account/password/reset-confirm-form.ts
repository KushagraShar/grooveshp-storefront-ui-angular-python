import { Component, computed } from '@angular/core';
import { asyncSetup } from '@core/lifecycle';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiIcon } from '@ui/icon/icon';
import { UiProgress } from '@ui/progress/progress';
import { WebsideFormPasswordInput } from '@app/components/variants/webside/form/password-input';
import { usePasswordResetConfirm } from '@app/composables/use-password-reset-confirm';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { passwordStrength } from '@app/utils/password-strength';
import { MESSAGES } from './reset-confirm-form.i18n';

@Component({
  selector: 'app-webside-account-password-reset-confirm-form',
  imports: [UiAlert, UiButton, UiForm, UiFormField, UiIcon, UiProgress, UiSlot, WebsideFormPasswordInput],
  host: { 'data-host': '' },
  templateUrl: './reset-confirm-form.html',
})
export class WebsideAccountPasswordResetConfirmForm {
  protected readonly cx = cx;
  protected readonly String = String;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/Account/Password/ResetConfirmForm', MESSAGES);
    const { key, hasError, isSubmitting, newPassword1, newPassword2, schema, onSubmit } = await usePasswordResetConfirm(
      {
        mismatch: () => t('form.newPassword2.errors.match'),
        successDescription: () => t('success.description'),
        successIcon: 'i-heroicons-check-circle',
      },
    );
    const strength = computed(() => passwordStrength(newPassword1()));
    const requirements = computed(() =>
      strength().requirements.map((requirement) => ({
        met: requirement.met,
        text: t(`password.requirements.${requirement.id}`),
      })),
    );
    const score = computed(() => strength().score);
    const color = computed(() => strength().color);
    const strengthText = computed(() => {
      if (score() === 0) return t('password.strength.none');
      if (score() <= 2) return t('password.strength.weak');
      if (score() === 3) return t('password.strength.medium');
      return t('password.strength.strong');
    });
    return {
      t,
      key,
      hasError,
      isSubmitting,
      newPassword1,
      newPassword2,
      schema,
      onSubmit,
      requirements,
      score,
      color,
      strengthText,
    };
  });
}
