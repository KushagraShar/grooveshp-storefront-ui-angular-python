import { Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiLink } from '@ui/link/link';
import { AccountProviderSignup } from '@app/components/account/provider-signup';
import { AuthPanel } from '@app/components/auth/panel';
import useAuthInfo from '@app/composables/use-auth-info';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './provider-signup.i18n';

@Component({
  selector: 'app-storefront-auth-provider-signup',
  imports: [AccountProviderSignup, AuthPanel, UiLink],
  host: { 'data-host': '' },
  templateUrl: './provider-signup.html',
})
export class StorefrontAuthProviderSignup {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Storefront/Auth/ProviderSignup', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  private readonly authInfo = useAuthInfo();

  /** The provider the shopper came through, when the pending flow names it. */
  protected readonly providerName = computed(() => this.authInfo?.pendingFlow?.provider?.name);

  constructor() {
    useHead({ title: () => this.i18n.t('title') });
  }
}
