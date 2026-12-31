import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiSeparator } from '@ui/separator/separator';
import { AuthenticatorType, Flows } from '@shared/constants/index';
import type { AllAuthFlow } from '@shared/openapi-allauth/types.gen';
import { useMfaReauthenticationMethods } from '@app/composables/use-mfa-methods';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reauthenticate-flow.i18n';

@Component({
  selector: 'app-account2-fa-reauthenticate-flow',
  imports: [UiButton, UiSeparator],
  host: { 'data-host': '' },
  templateUrl: './reauthenticate-flow.html',
})
export class Account2FaReauthenticateFlow {
  readonly flow = input<AllAuthFlow['id']>();

  protected readonly i18n = useStoreI18n('components/Account/2Fa/ReauthenticateFlow', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly mfaReauthenticationMethods = useMfaReauthenticationMethods();

  private readonly flowIcons: Record<string, string> = {
    [Flows.REAUTHENTICATE]: 'i-lucide-lock-keyhole',
    [Flows.REAUTHENTICATE_BY_CODE]: 'i-lucide-mail',
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.TOTP}`]: 'i-lucide-smartphone',
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.RECOVERY_CODES}`]: 'i-lucide-life-buoy',
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.WEBAUTHN}`]: 'i-lucide-key-round',
  };

  private readonly flowLabels: Record<string, string> = {
    [Flows.REAUTHENTICATE]: this.i18n.t('reauthenticate.title'),
    [Flows.REAUTHENTICATE_BY_CODE]: this.i18n.t('reauthenticate_by_code.title'),
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.TOTP}`]: this.i18n.t('mfa_reauthenticate.totp'),
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.RECOVERY_CODES}`]: this.i18n.t(
      'mfa_reauthenticate.recovery_codes',
    ),
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.WEBAUTHN}`]: this.i18n.t('mfa_reauthenticate.webauthn'),
  };

  protected readonly otherMethods = computed(() =>
    this.mfaReauthenticationMethods.others().map((method) => ({
      ...method,
      label: this.flowLabels[method.key] || method.id,
      icon: this.flowIcons[method.key] || 'i-heroicons-shield-check',
    })),
  );
}
