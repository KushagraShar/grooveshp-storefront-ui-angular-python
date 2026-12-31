import { Component, input, output, signal } from '@angular/core';
import { useHead } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiFormField } from '@ui/form-field/form-field';
import { UiIcon } from '@ui/icon/icon';
import { useToast } from '@ui/toast/use-toast';
import { AuthChangeEvent, Flows } from '@shared/constants/index';
import { WebsideAccount2FaReauthenticateFlow } from '@app/components/variants/webside/account/2fa/reauthenticate-flow';
import { WebsideFormPasswordInput } from '@app/components/variants/webside/form/password-input';
import { useAuthEventGuard } from '@app/composables/use-auth-flow-guard';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { usePasswordReauthentication } from '@app/composables/use-password-reauthentication';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './reauthenticate.i18n';

@Component({
  selector: 'app-webside-storefront-auth-reauthenticate',
  imports: [
    UiAlert,
    UiAttrs,
    UiButton,
    UiCard,
    UiFormField,
    UiIcon,
    UiSlot,
    WebsideAccount2FaReauthenticateFlow,
    WebsideFormPasswordInput,
  ],
  host: { 'data-host': '' },
  templateUrl: './reauthenticate.html',
})
export class WebsideStorefrontAuthReauthenticate {
  readonly reauthenticate = output<void>();

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly Flows = Flows;

  protected readonly state = asyncSetup(async (scope) => {
    const toast = useToast();
    const { t } = useStoreI18n('components/variants/webside/Storefront/Auth/Reauthenticate', MESSAGES);
    // Every account route rendered with the document title left at the
    // store name, twice — 46 pages whose browser tab and history entry were
    // indistinguishable. The `title` string was already here and simply
    // never applied.
    useHead({ title: () => t('title') });
    await useAuthEventGuard(AuthChangeEvent.REAUTHENTICATION_REQUIRED);
    const password = signal('');
    scope(() => useKeepTypedBeforeHydration(reactiveState({ password })));
    const { loading, submit } = scope(() =>
      usePasswordReauthentication(() => ({
        title: t('success.title'),
        description: t('success.description'),
        color: 'success',
        icon: 'i-heroicons-check-circle',
      })),
    );
    const onSubmit = async () => {
      if (!password()) {
        toast.add({
          title: t('validation.required'),
          color: 'error',
        });
        return;
      }

      if (await submit(password())) this.reauthenticate.emit();
    };
    return { t, password, loading, onSubmit };
  });
}
