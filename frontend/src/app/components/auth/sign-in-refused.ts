import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiAlert } from '@ui/alert/alert';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './sign-in-refused.i18n';

/**
 * Under a sign-in form whose email and password were refused: what to do next.
 * An account is made when the code of its sign-up is entered, so a shopper who
 * left that page has none to sign in to, and is asked about it. The same words
 * for every address: they follow the answer, never the address typed. Used by
 * every design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
@Component({
  selector: 'app-auth-sign-in-refused',
  imports: [UiAlert],
  host: { 'data-host': '' },
  templateUrl: './sign-in-refused.html',
})
export class AuthSignInRefused {
  readonly refused = input.required<boolean>();

  protected readonly i18n = useStoreI18n('components/Auth/SignInRefused', MESSAGES);
  private readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  private readonly authLinks = useAuthLinks();

  protected readonly actions = computed(() => [
    {
      label: this.i18n.t('sign_up'),
      to: this.localePath(this.authLinks.authLink('account-signup')),
      color: 'neutral' as const,
      variant: 'outline' as const,
    },
    {
      label: this.i18n.t('reset'),
      to: this.localePath(this.authLinks.authLink('account-password-reset')),
      color: 'neutral' as const,
      variant: 'outline' as const,
    },
  ]);
}
