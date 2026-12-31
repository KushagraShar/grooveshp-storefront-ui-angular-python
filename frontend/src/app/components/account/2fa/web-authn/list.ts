import { Component, input, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { UiInput } from '@ui/input/input';
import { AccountSection } from '@app/components/account/section';
import { ShopTime } from '@app/components/shop-time';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWebAuthnKeys } from '@app/composables/use-web-authn-keys';
import { MESSAGES } from './list.i18n';

/**
 * The shopper's passkeys and security keys, as the boards draw them: a
 * section with "Add passkey", one row per key — its name, whether it is
 * a passkey (signs in on its own) or a security key (a second factor),
 * when it was added and last used — renamed in place, or removed once
 * the shopper confirms (a key can be their only way to sign in, or the
 * factor that keeps two-step verification on). One change at a time.
 *
 * The rows are the auth store's authenticators, refreshed after every
 * change, so the Security page's two-step tile counts the same keys.
 * Allauth may answer a change with a re-authentication flow; the auth
 * plugin routes that, and the store refresh afterwards shows the result.
 */
@Component({
  selector: 'app-account2-fa-web-authn-list',
  imports: [AccountSection, ShopTime, UiButton, UiInput, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './list.html',
})
export class Account2FaWebAuthnList {
  readonly rootAttrs = input<RootAttrs>();

  protected readonly i18n = useStoreI18n('components/Account/2Fa/WebAuthn/List', MESSAGES);
  protected readonly localePath = useLocalePath();

  protected readonly webAuthnKeys = useWebAuthnKeys({
    renamed: () => ({ title: this.i18n.t('renamed'), color: 'success' }),
    removed: () => ({ title: this.i18n.t('removed'), color: 'success' }),
    failed: () => this.i18n.t('error'),
  });

  protected readonly renaming = signal<number | null>(null);
  protected readonly draftName = signal('');
  protected readonly confirming = signal<number | null>(null);
  protected readonly epoch = (seconds: number) => new Date(seconds * 1000).toISOString();

  protected startRename(id: number, name: string | undefined) {
    this.renaming.set(id);
    this.draftName.set(name ?? '');
  }

  protected async rename(id: number) {
    if (await this.webAuthnKeys.rename(id, this.draftName())) this.renaming.set(null);
    this.confirming.set(null);
  }

  protected async remove(id: number) {
    await this.webAuthnKeys.remove(id);
    this.confirming.set(null);
  }
}
