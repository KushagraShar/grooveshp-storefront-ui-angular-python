import { Component, computed, output } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { navigateTo } from '@core/routing/navigation';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiIcon } from '@ui/icon/icon';
import { UiProgress } from '@ui/progress/progress';
import { WebsideFormCardHeader } from '@app/components/variants/webside/form/card-header';
import { WebsideFormPasswordInput } from '@app/components/variants/webside/form/password-input';
import { usePasswordChange } from '@app/composables/use-password-change';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { passwordStrength } from '@app/utils/password-strength';
import { MESSAGES } from './change-form.i18n';

@Component({
  selector: 'app-webside-account-password-change-form',
  imports: [
    UiAlert,
    UiButton,
    UiCard,
    UiForm,
    UiFormField,
    UiIcon,
    UiProgress,
    UiSlot,
    WebsideFormCardHeader,
    WebsideFormPasswordInput,
  ],
  host: { 'data-host': '' },
  templateUrl: './change-form.html',
})
export class WebsideAccountPasswordChangeForm {
  readonly changePassword = output<void>();

  protected readonly cx = cx;
  protected readonly navigateTo = navigateTo;
  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly localePath = useLocalePath();
  protected readonly i18n = useStoreI18n('components/variants/webside/Account/Password/ChangeForm', MESSAGES);

  protected readonly passwordChange = usePasswordChange({
    fieldLabels: () => ({ field: this.i18n.t('password.new'), other: this.i18n.t('password.confirm') }),
    successIcon: 'i-heroicons-check-circle',
  });

  private readonly passwordStrengthResult = computed(() => passwordStrength(this.passwordChange.state.new_password));

  protected readonly passwordStrengthRequirements = computed(() =>
    this.passwordStrengthResult().requirements.map((requirement) => ({
      met: requirement.met,
      text: this.i18n.t(`password.requirements.${requirement.id}`),
    })),
  );

  protected readonly passwordScore = computed(() => this.passwordStrengthResult().score);
  protected readonly strengthColor = computed(() => this.passwordStrengthResult().color);

  protected readonly strengthText = computed(() => {
    if (this.passwordScore() === 0) return this.i18n.t('password.strength.none');
    if (this.passwordScore() <= 2) return this.i18n.t('password.strength.weak');
    if (this.passwordScore() === 3) return this.i18n.t('password.strength.medium');
    return this.i18n.t('password.strength.strong');
  });

  protected async onSubmit() {
    if (!(await this.passwordChange.submit())) return;
    this.changePassword.emit();
    await navigateTo(this.localePath('account'));
  }
}
