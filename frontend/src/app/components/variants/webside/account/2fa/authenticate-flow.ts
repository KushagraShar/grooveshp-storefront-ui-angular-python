import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { UiButton } from '@ui/button/button';
import { UiSeparator } from '@ui/separator/separator';
import { AuthenticatorType, Flows } from '@shared/constants/index';
import type { AuthenticatorTypeValues } from '@shared/types/all-auth';
import { usePendingFlowGuard } from '@app/composables/use-auth-flow-guard';
import { useMfaAuthenticateMethods } from '@app/composables/use-mfa-methods';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './authenticate-flow.i18n';

@Component({
  selector: 'app-webside-account2-fa-authenticate-flow',
  imports: [UiButton, UiSeparator],
  host: { 'data-host': '' },
  templateUrl: './authenticate-flow.html',
})
export class WebsideAccount2FaAuthenticateFlow {
  readonly authenticatorType = input.required<AuthenticatorTypeValues>();

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/variants/webside/Account/2Fa/AuthenticateFlow', MESSAGES);
    const localePath = useLocalePath();
    await usePendingFlowGuard(Flows.MFA_AUTHENTICATE);
    const { flow, next, alternatives } = scope(() => useMfaAuthenticateMethods());
    const labels = {
      [AuthenticatorType.TOTP]: t('mfa_reauthenticate.totp'),
      [AuthenticatorType.RECOVERY_CODES]: t('mfa_reauthenticate.recovery_codes'),
      [AuthenticatorType.WEBAUTHN]: t('mfa_reauthenticate.webauthn'),
    };
    const icons = {
      [AuthenticatorType.TOTP]: 'i-heroicons-device-phone-mobile',
      [AuthenticatorType.RECOVERY_CODES]: 'i-heroicons-key',
      [AuthenticatorType.WEBAUTHN]: 'i-heroicons-finger-print',
    };
    // The OTHER factors: the one in use is this page.
    const filteredFlows = computed(() =>
      alternatives().map((method) => ({
        label: labels[method.type],
        id: method.type,
        icon: icons[method.type],
        path: method.path,
      })),
    );
    return { t, localePath, flow, next, filteredFlows };
  });
}
