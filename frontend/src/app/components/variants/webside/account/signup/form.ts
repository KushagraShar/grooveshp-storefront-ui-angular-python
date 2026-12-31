import { booleanAttribute, Component, input, signal } from '@angular/core';
import * as z from 'zod';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { useRuntimeConfig } from '@core/runtime-config';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiImage } from '@ui/image/image';
import { UiInput } from '@ui/input/input';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { MarketingOptOut } from '@app/components/marketing-opt-out';
import { TenantLogo } from '@app/components/tenant/logo';
import { WebsideAccountProviderList } from '@app/components/variants/webside/account/provider/list';
import { WebsideFormPasswordInput } from '@app/components/variants/webside/form/password-input';
import { WebsideFormPasswordStrengthMeter } from '@app/components/variants/webside/form/password-strength-meter';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useDevice } from '@app/composables/use-device';
import { useIsPlatformTenant } from '@app/composables/use-is-platform-tenant';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useNewsletterOptIn } from '@app/composables/use-newsletter-signup';
import { useSignup } from '@app/composables/use-signup';
import { useSocialProviders } from '@app/composables/use-social-providers';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useAuthStore } from '@app/stores/auth';
import { useTenantStore } from '@app/stores/tenant';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './form.i18n';

@Component({
  selector: 'app-webside-account-signup-form',
  imports: [
    MarketingOptOut,
    TenantLogo,
    UiButton,
    UiCheckbox,
    UiForm,
    UiFormField,
    UiImage,
    UiInput,
    UiSkeleton,
    UiSlot,
    WebsideAccountProviderList,
    WebsideFormPasswordInput,
    WebsideFormPasswordStrengthMeter,
  ],
  host: { 'data-host': '' },
  templateUrl: './form.html',
})
export class WebsideAccountSignupForm {
  readonly email = input<string>();
  readonly embedded = input(false, { transform: booleanAttribute });

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly state = asyncSetup(async (scope) => {
    const { status } = useAuthStore();
    const { hasProviders } = useSocialProviders();
    const { t } = useStoreI18n('components/variants/webside/Account/Signup/Form', MESSAGES);
    const localePath = useLocalePath();
    // Links between auth pages keep the destination the shopper came with.
    const { authLink } = useAuthLinks();
    const { isMobileOrTablet } = useDevice();
    const tenantStore = useTenantStore();
    const isPlatform = useIsPlatformTenant();
    const config = useRuntimeConfig();
    const selected = signal(false);
    const newsletter = await useNewsletterOptIn({ source: 'signup', failureTitle: () => t('newsletter_failed') });
    const {
      email: emailSchema,
      password,
      marketingOptOut,
      isSubmitting,
      signup,
    } = scope(() =>
      useSignup({
        messages: {
          email: () => t('email.validation.email'),
          minimum: (min) => t('password1.validation.min', { min }),
        },
        onCreated: newsletter.subscribeIfAsked,
      }),
    );
    const schema = z
      .object({
        email: emailSchema,
        password,
        password2: z.string({
          error: (issue) => (issue.input === undefined ? t('validation.required') : undefined),
        }),
      })
      .refine((data) => data.password === data.password2, {
        error: t('password2.validation.match'),
        path: ['password2'],
      });
    const state = reactiveState<Partial<z.output<typeof schema>>>({
      email: this.email(),
      password: undefined,
      password2: undefined,
    });
    scope(() => useKeepTypedBeforeHydration(state));
    const onSubmit = (event: { data: z.output<typeof schema> }) => signup(event.data);
    return {
      status,
      hasProviders,
      t,
      localePath,
      authLink,
      isMobileOrTablet,
      tenantStore,
      isPlatform,
      config,
      selected,
      newsletter,
      marketingOptOut,
      isSubmitting,
      schema,
      state,
      onSubmit,
    };
  });
}
