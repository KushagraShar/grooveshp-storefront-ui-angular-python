import { booleanAttribute, Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiLink } from '@ui/link/link';
import { useSocialProviders } from '@app/composables/use-social-providers';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { AccountProviderIcon } from './icon';
import { MESSAGES } from './list.i18n';

/**
 * The store's usable social sign-in providers as labelled buttons, one per row.
 * Renders nothing on a store without one (`useSocialProviders`).
 *
 * Google's own rules for its button: its colour "G" sits only on Google's
 * light or dark fill with its stroke (`--google-signin-*`), and the label
 * names the action ("Continue with Google"), never "Google" alone. Every
 * other provider keeps the neutral outline and its name.
 */
@Component({
  selector: 'app-account-provider-list',
  imports: [AccountProviderIcon, UiButton, UiLink, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class AccountProviderList {
  readonly loading = input(false, { transform: booleanAttribute });

  protected readonly i18n = useStoreI18n('components/Account/Provider/List', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly socialProviders = useSocialProviders();
}
