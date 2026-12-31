import { Component, input, output, signal } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiLink } from '@ui/link/link';
import { AuthChangeEvent, Flows } from '@shared/constants/index';
import { Account2FaReauthenticateFlow } from '@app/components/account/2fa/reauthenticate-flow';
import { AuthPanel } from '@app/components/auth/panel';
import { FormPasswordInput } from '@app/components/form/password-input';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { usePasswordReauthentication } from '@app/composables/use-password-reauthentication';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reauthenticate.i18n';

@Component({
  selector: 'app-storefront-auth-reauthenticate',
  imports: [Account2FaReauthenticateFlow, AuthPanel, FormPasswordInput, UiButton, UiFormField, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './reauthenticate.html',
})
export class StorefrontAuthReauthenticate {
  readonly reauthenticate = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly Flows = Flows;

  protected readonly state = asyncSetup(async (scope) => {
    const { t } = useStoreI18n('components/Storefront/Auth/Reauthenticate', MESSAGES);
    const localePath = useLocalePath();
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    const password = signal('');
    scope(() => useKeepTypedBeforeHydration(reactiveState({ password })));
    const { loading, submit } = scope(() =>
      usePasswordReauthentication(() => ({
        title: t('success'),
        color: 'success',
        icon: 'i-lucide-circle-check',
      })),
    );
    const onSubmit = async () => {
      if (!password()) return;
      if (await submit(password())) this.reauthenticate.emit();
    };
    return { t, localePath, password, loading, onSubmit };
  });
}
