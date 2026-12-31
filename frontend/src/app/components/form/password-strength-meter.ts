import { Component, computed, input } from '@angular/core';
import { countTo } from '@core/collections';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { passwordStrength } from '@app/utils/password-strength';
import type { PasswordStrengthColor } from '@app/utils/password-strength';
import { MESSAGES } from './password-strength-meter.i18n';

const FILL: Record<PasswordStrengthColor, string> = {
  neutral: 'bg-accented',
  error: 'bg-error',
  warning: 'bg-warning',
  success: 'bg-success',
};

/**
 * How strong a new password is: four segments filling as it meets the
 * rubric, and one line saying the verdict and the rubric — the board's
 * "Strong · 8+ characters, …" under the field.
 *
 * The rubric is advisory: length ≥ 8, a digit, a lowercase and an
 * uppercase letter, scored as the number met. Django enforces only the
 * length (8), "not all digits", "not common" and "not like your
 * details", so a form never gates on the score — the server's own
 * refusals arrive as its translated error codes. Letters are Unicode
 * classes: `[a-z]` never matches Greek, so «Καλημέρα2024» scored as if
 * it had no letters at all.
 */
@Component({
  selector: 'app-form-password-strength-meter',
  host: { 'data-host': '' },
  templateUrl: './password-strength-meter.html',
})
export class FormPasswordStrengthMeter {
  readonly password = input.required<string>();

  protected readonly countTo = countTo;
  protected readonly FILL = FILL;

  protected readonly i18n = useStoreI18n('components/Form/PasswordStrengthMeter', MESSAGES);
  private readonly strength = computed(() => passwordStrength(this.password()));
  readonly score = computed(() => this.strength().score);
  readonly color = computed(() => this.strength().color);

  protected readonly label = computed(() => {
    if (this.score() <= 2) return this.i18n.t('strength.weak');
    if (this.score() === 3) return this.i18n.t('strength.medium');
    return this.i18n.t('strength.strong');
  });
}
