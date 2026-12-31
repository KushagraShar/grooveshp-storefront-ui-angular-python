import { Component, computed, input } from '@angular/core';
import { useHead } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { RedirectToURLs } from '@shared/constants/index';
import { AuthPanel } from '@app/components/auth/panel';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useProviderCallback } from '@app/composables/use-provider-callback';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './provider-callback.i18n';

/**
 * Where the storefront's own OAuth routes land, `?provider=&process=`
 * (or `?provider=&error=` when the provider refused). The provider's
 * tokens sit in the server session, never in the URL: they are read once
 * from `/api/auth/oauth-params` and sent to allauth's provider-token
 * endpoint.
 *
 * Signing in: navigation afterwards belongs to the auth plugin's
 * `auth:change` chain, and this page only shows a failure. A first-time
 * shopper's pending `provider_signup` is the "finish signing up"
 * hand-off, not a failure.
 *
 * Linking an account (Security → Connected accounts): a signed-in
 * shopper only ever arrives here from "Connect", since every sign-in
 * entry point is a guest page. Allauth answers a link with the same
 * session whether it linked the account or refused it as another
 * shopper's, and the auth chain sees no change to act on — so this page
 * reads the shopper's linked accounts back, says which it was, and
 * returns them to the Security page either way.
 */
@Component({
  selector: 'app-storefront-auth-provider-callback',
  imports: [AuthPanel, UiButton],
  host: { 'data-host': '' },
  templateUrl: './provider-callback.html',
})
export class StorefrontAuthProviderCallback {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly RedirectToURLs = RedirectToURLs;

  protected readonly i18n = useStoreI18n('components/Storefront/Auth/ProviderCallback', MESSAGES);

  protected readonly providerCallback = useProviderCallback({
    outcome: (outcome) => this.i18n.t(`connect.${outcome}`),
  });

  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly title = computed(() => {
    if (this.providerCallback.error()) return this.i18n.t('title.error');
    return this.providerCallback.connecting ? this.i18n.t('title.connecting') : this.i18n.t('title.loading');
  });

  constructor() {
    // The page's document title — see the sibling auth bodies. Its heading
    // is conditional (still connecting, or failed), and the tab should say
    // the same thing rather than the store name twice.
    useHead({ title: () => this.title() });
  }
}
