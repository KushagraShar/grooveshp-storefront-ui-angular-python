import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { navigateTo } from '@core/routing/navigation';
import { useRouter } from '@core/routing/router';
import { UiBadge } from '@ui/badge/badge';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { authPanelTagline } from '@shared/utils/auth-panel';
import { Anchor } from '@app/components/anchor';
import { ChromeSkipLink } from '@app/components/chrome/skip-link';
import { CookieSettingsButton } from '@app/components/cookie/settings-button';
import { ImgWithFallback } from '@app/components/img-with-fallback';
import { StorefrontAuthPage } from '@app/components/storefront/auth-page';
import { TenantLogo } from '@app/components/tenant/logo';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreSettings } from '@app/composables/use-store-settings';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './auth-split.i18n';

/**
 * The sign-in pages in the Volt design: one question on the screen.
 *
 * Desk: the store's ink panel on the left — logo at the top, its name
 * and its line at the foot — and the form centred on the warm ground on
 * the right; no header, site footer or assistant. Phone: a slim bar with a
 * way back and the logo, then the form; no site footer or tab bar. Both
 * keep the cookie settings under the form.
 *
 * Chosen per request by `middleware/design-layout.ts`, never by
 * a page file: a store with its own design keeps its layout.
 */
@Component({
  selector: 'app-auth-split-layout',
  imports: [
    NgTemplateOutlet,
    Anchor,
    ChromeSkipLink,
    CookieSettingsButton,
    ImgWithFallback,
    StorefrontAuthPage,
    TenantLogo,
    UiBadge,
    UiButton,
    UiSlot,
  ],
  host: { 'data-host': '' },
  templateUrl: './auth-split.html',
})
export class AuthSplitLayout {
  /** The page inside: this is drawn from code (`UiDynamic`), never as a tag. */
  readonly slotTemplates = input.required<SlotMap>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('layouts/auth-split', MESSAGES);
  protected readonly tenantStore = useTenantStore();
  private readonly localePath = useLocalePath();
  private readonly router = useRouter();
  protected readonly storeName = computed(() => this.tenantStore.storeName() || '');

  // The panel's photo and line come from the AUTH_PANEL setting, and nothing
  // else: without a line it shows none, without a photo it keeps its plain ink.
  private readonly storeSettings = useStoreSettings();

  protected readonly photo = computed(() => this.storeSettings.authPanel()?.imageUrl || '');

  protected readonly tagline = computed(() =>
    this.storeSettings.authPanel() ? authPanelTagline(this.storeSettings.authPanel()!, this.i18n.locale()) : '',
  );

  /** Back to where the shopper came from, or to the shop when they came from outside it. */
  protected goBack() {
    if (window.history.state?.back) this.router.back();
    else navigateTo(this.localePath('index'));
  }
}
