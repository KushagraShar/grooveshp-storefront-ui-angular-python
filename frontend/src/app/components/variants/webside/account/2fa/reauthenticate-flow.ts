import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiBadge } from '@ui/badge/badge';
import { cx } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { UiSeparator } from '@ui/separator/separator';
import { AuthenticatorType, Flows } from '@shared/constants/index';
import type { AllAuthFlow } from '@shared/openapi-allauth/types.gen';
import { useMfaReauthenticationMethods } from '@app/composables/use-mfa-methods';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reauthenticate-flow.i18n';

@Component({
  selector: 'app-webside-account2-fa-reauthenticate-flow',
  imports: [UiBadge, UiIcon, UiLink, UiSeparator],
  host: { 'data-host': '' },
  templateUrl: './reauthenticate-flow.html',
})
export class WebsideAccount2FaReauthenticateFlow {
  readonly flow = input<AllAuthFlow['id']>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Account/2Fa/ReauthenticateFlow', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly mfaReauthenticationMethods = useMfaReauthenticationMethods();

  private readonly flowIcons: Record<string, string> = {
    [Flows.REAUTHENTICATE]: 'i-heroicons-lock-closed',
    [Flows.REAUTHENTICATE_BY_CODE]: 'i-heroicons-envelope',
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.TOTP}`]: 'i-heroicons-device-phone-mobile',
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.RECOVERY_CODES}`]: 'i-heroicons-key',
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.WEBAUTHN}`]: 'i-heroicons-finger-print',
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

  private readonly flowDescriptions: Record<string, string> = {
    [Flows.REAUTHENTICATE]: this.i18n.t('reauthenticate.description'),
    [Flows.REAUTHENTICATE_BY_CODE]: this.i18n.t('reauthenticate_by_code.description'),
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.TOTP}`]: this.i18n.t('mfa_reauthenticate.totp_description'),
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.RECOVERY_CODES}`]: this.i18n.t(
      'mfa_reauthenticate.recovery_codes_description',
    ),
    [`${Flows.MFA_REAUTHENTICATE}:${AuthenticatorType.WEBAUTHN}`]: this.i18n.t(
      'mfa_reauthenticate.webauthn_description',
    ),
  };

  protected readonly methods = computed(() =>
    this.mfaReauthenticationMethods.methods().map((method) => ({
      ...method,
      label: this.flowLabels[method.key] || method.id,
      description: this.flowDescriptions[method.key] || '',
      icon: this.flowIcons[method.key] || 'i-heroicons-shield-check',
      iconColor: 'text-info',
    })),
  );
}
