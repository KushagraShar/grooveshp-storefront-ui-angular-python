import { Component, input, signal } from '@angular/core';
import * as z from 'zod';
import { useLocalePath } from '@core/i18n';
import { asyncSetup } from '@core/lifecycle';
import { reactiveState } from '@core/reactivity';
import { UiButton } from '@ui/button/button';
import { UiCheckbox } from '@ui/checkbox/checkbox';
import { UiSlot } from '@ui/core/slot';
import { UiFormField } from '@ui/form-field/form-field';
import { UiForm } from '@ui/form/form';
import { UiInput } from '@ui/input/input';
import { UiLink } from '@ui/link/link';
import { UiSeparator } from '@ui/separator/separator';
import { UiSkeleton } from '@ui/skeleton/skeleton';
import { AccountProviderList } from '@app/components/account/provider/list';
import { FormPasswordInput } from '@app/components/form/password-input';
import { FormPasswordStrengthMeter } from '@app/components/form/password-strength-meter';
import { MarketingOptOut } from '@app/components/marketing-opt-out';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useKeepTypedBeforeHydration } from '@app/composables/use-keep-typed-before-hydration';
import { useNewsletterOptIn } from '@app/composables/use-newsletter-signup';
import { useSignup } from '@app/composables/use-signup';
import { useSocialProviders } from '@app/composables/use-social-providers';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useAuthStore } from '@app/stores/auth';
import { scrollToFirstFormError } from '@app/utils/form-errors';
import { MESSAGES } from './form.i18n';

/**
 * Making an account, in the board's order: a passkey, then email and
 * one password (the meter under it says how strong), the terms, the
 * newsletter opt-in, then the store's social providers.
 *
 * One password field, not two: the field reveals what was typed, and a
 * second box only doubled the chance of a typo the first one would have
 * shown. The newsletter box is offered when the store can honour it
 * (`useNewsletterOptIn`); its label is the store's consent sentence,
 * which is what Django stores as the proof, and the subscription is
 * requested once the account exists — a failure there never undoes the
 * account.
 *
 * `email` starts the form with an address: the order's, where the
 * thank-you page offers a guest an account.
 */
@Component({
  selector: 'app-account-signup-form',
  imports: [
    AccountProviderList,
    FormPasswordInput,
    FormPasswordStrengthMeter,
    MarketingOptOut,
    UiButton,
    UiCheckbox,
    UiForm,
    UiFormField,
    UiInput,
    UiLink,
    UiSeparator,
    UiSkeleton,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './form.html',
})
export class AccountSignupForm {
  readonly email = input<string>();

  protected readonly scrollToFirstFormError = scrollToFirstFormError;

  protected readonly state = asyncSetup(async (scope) => {
    const authStore = useAuthStore();
    const { config, status } = authStore;
    const { hasProviders } = useSocialProviders();
    const { t } = useStoreI18n('components/Account/Signup/Form', MESSAGES);
    const localePath = useLocalePath();
    // Links between auth pages keep the destination the shopper came with.
    const { authLink } = useAuthLinks();
    const newsletter = await useNewsletterOptIn({ source: 'signup', failureTitle: () => t('newsletter_failed') });
    const acceptedTerms = signal(false);
    const {
      email: emailSchema,
      password,
      marketingOptOut,
      isSubmitting,
      signup,
    } = scope(() =>
      useSignup({
        messages: {
          email: () => t('validation.email.valid'),
          minimum: (min) => t('validation.min', { min }),
        },
        onCreated: newsletter.subscribeIfAsked,
      }),
    );
    const schema = z.object({ email: emailSchema, password });
    type Schema = z.output<typeof schema>;
    const state = reactiveState<Partial<Schema>>({
      email: this.email(),
      password: undefined,
    });
    scope(() => useKeepTypedBeforeHydration(state));
    const onSubmit = (event: { data: Schema }) => signup(event.data);
    return {
      config,
      status,
      hasProviders,
      t,
      localePath,
      authLink,
      newsletter,
      acceptedTerms,
      marketingOptOut,
      isSubmitting,
      schema,
      state,
      onSubmit,
    };
  });
}
