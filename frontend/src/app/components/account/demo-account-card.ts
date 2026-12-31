import { booleanAttribute, Component, computed, input, output, signal } from '@angular/core';
import { useMounted } from '@core/lifecycle';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { useCopy } from '@app/composables/use-copy';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useStoreSettings } from '@app/composables/use-store-settings';
import { MESSAGES } from './demo-account-card.i18n';

interface DemoAccount {
  key: 'retail' | 'wholesale';
  email: string;
  password: string;
}

/**
 * The demo store's shared accounts, offered on its sign-in page.
 *
 * A prospect cannot see the signed-in half of a shop — orders, saved
 * addresses, loyalty, favourites — without an account, and asking them
 * to make one to look around is the point at which they leave. So this
 * store publishes one and says so.
 *
 * A second, WHOLESALE account is offered when the store has one. It is
 * deliberately not first: a B2B account changes every price on the
 * storefront, so a prospect handed only that login would read wholesale
 * numbers as the retail ones.
 *
 * One strip, one row per account — who it is, its email, its password
 * masked with a copy button, and a "Sign in" that hands the credentials
 * to the page's form (`login`): the form owns the one sign-in path, the
 * pending two-factor flow and the `next` bookkeeping. Not a second set
 * of form fields — two pairs of them stacked over the real form read as
 * three login forms.
 *
 * Fails CLOSED per account: the merchant setting must be on, and BOTH
 * that account's credentials must be non-empty. They reach the browser
 * through the public settings payload, which is exactly what the
 * operator opts into by turning the flag on — Django's setting
 * description says so — and no other tenant has it on.
 *
 * Client-only: a cached anonymous page is shared by every visitor, and
 * whether the strip renders depends on the settings payload for THIS
 * store rather than on the build.
 */
@Component({
  selector: 'app-account-demo-account-card',
  imports: [UiBadge, UiButton],
  host: { 'data-host': '' },
  templateUrl: './demo-account-card.html',
})
export class AccountDemoAccountCard {
  /** True while the form this strip drives is signing in. */
  readonly loading = input(false, { transform: booleanAttribute });

  readonly login = output<{ email: string; password: string }>();

  protected readonly mounted = useMounted();
  protected readonly i18n = useStoreI18n('components/Account/DemoAccountCard', MESSAGES);
  private readonly enabled = useStorePreference('demoAccount');
  private readonly storeSettings = useStoreSettings();

  protected readonly accounts = computed<DemoAccount[]>(() => {
    if (!this.enabled()) return [];
    const rows: DemoAccount[] = [];
    const demo = this.storeSettings.values();
    if (demo?.demoAccountEmail && demo.demoAccountPassword) {
      rows.push({ key: 'retail', email: demo.demoAccountEmail, password: demo.demoAccountPassword });
    }
    if (demo?.demoAccountB2bEmail && demo.demoAccountB2bPassword) {
      rows.push({ key: 'wholesale', email: demo.demoAccountB2bEmail, password: demo.demoAccountB2bPassword });
    }
    return rows;
  });

  protected readonly copy = useCopy();
  protected readonly copiedKey = signal<DemoAccount['key'] | null>(null);

  protected async copyPassword(account: DemoAccount) {
    // Masked on the card, so a refusal gives it.
    if (await this.copy.copy(account.password, { reveal: true })) this.copiedKey.set(account.key);
  }
}
