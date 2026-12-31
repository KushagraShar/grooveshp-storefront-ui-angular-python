import { Component, computed, input } from '@angular/core';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiProgress } from '@ui/progress/progress';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { passwordStrength } from '@app/utils/password-strength';
import { MESSAGES } from './password-strength-meter.i18n';

/**
 * Password strength indicator — 4 requirements, 4-step progress bar.
 *
 * The rubric: length ≥ 8, a digit, a lowercase and an uppercase letter.
 * Score is `requirements met`.
 * Reduced-motion is inherited from the global CSS rule.
 */
@Component({
  selector: 'app-webside-form-password-strength-meter',
  imports: [UiIcon, UiProgress],
  host: { 'data-host': '' },
  templateUrl: './password-strength-meter.html',
})
export class WebsideFormPasswordStrengthMeter {
  readonly password = input.required<string>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Form/PasswordStrengthMeter', MESSAGES);
  private readonly strength = computed(() => passwordStrength(this.password()));

  protected readonly requirements = computed(() =>
    this.strength().requirements.map((requirement) => ({
      met: requirement.met,
      text: this.i18n.t(`requirements.${requirement.id}`),
    })),
  );

  readonly score = computed(() => this.strength().score);
  readonly color = computed(() => this.strength().color);

  protected readonly label = computed(() => {
    if (this.score() === 0) return this.i18n.t('strength.none');
    if (this.score() <= 2) return this.i18n.t('strength.weak');
    if (this.score() === 3) return this.i18n.t('strength.medium');
    return this.i18n.t('strength.strong');
  });
}
