import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useRoute } from '@core/routing/router';
import { UiAlert } from '@ui/alert/alert';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { returnPath } from '@app/utils/auth';
import type { DailyLimit } from '@app/utils/error';
import { MESSAGES } from './daily-limit.i18n';

/**
 * A daily limit of an address was reached (`dailyLimitOf`): too many wrong
 * codes, or too many emails of sign-ups. Codes for it work again the next day.
 * `otherWay` offers what to do meanwhile: the other ways to sign in, or to
 * confirm that it is them. The same words for every address. Used by every
 * design.
 *
 * The live region is in the DOM before the message is, so that a screen
 * reader hears it.
 */
@Component({
  selector: 'app-auth-daily-limit',
  imports: [UiAlert],
  host: { 'data-host': '' },
  templateUrl: './daily-limit.html',
})
export class AuthDailyLimit {
  readonly reached = input.required<DailyLimit | undefined>();
  readonly otherWay = input<'sign-in' | 'reauthenticate'>();

  private readonly i18n = useStoreI18n('components/Auth/DailyLimit', MESSAGES);
  private readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  private readonly authLinks = useAuthLinks();

  private readonly next = returnPath(useRoute().query.next);

  protected readonly words = computed(
    () =>
      this.reached() && {
        title: this.i18n.t(`${this.reached()!}.title`),
        description: this.i18n.t(`${this.otherWay() ?? this.reached()!}.description`),
      },
  );

  protected readonly actions = computed(() => {
    if (!this.otherWay()) return undefined;
    const links =
      this.otherWay()! === 'sign-in'
        ? [
            { label: this.i18n.t('sign-in.password'), to: this.authLinks.authLink('account-login') },
            { label: this.i18n.t('sign-in.reset'), to: this.authLinks.authLink('account-password-reset') },
          ]
        : [
            {
              label: this.i18n.t('reauthenticate.other'),
              to: { name: 'account-reauthenticate' as const, query: this.next ? { next: this.next } : undefined },
            },
          ];
    return links.map(({ label, to }) => ({
      label,
      to: this.localePath(to),
      color: 'neutral' as const,
      variant: 'outline' as const,
    }));
  });
}
