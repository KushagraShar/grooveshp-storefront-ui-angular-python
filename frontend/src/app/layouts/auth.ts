import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { useRuntimeConfig } from '@core/runtime-config';
import { UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { Anchor } from '@app/components/anchor';
import { ChromeSkipLink } from '@app/components/chrome/skip-link';
import { CookieSettingsButton } from '@app/components/cookie/settings-button';
import { StorefrontAuthPage } from '@app/components/storefront/auth-page';
import { TenantLogo } from '@app/components/tenant/logo';
import { useTenantStore } from '@app/stores/tenant';

@Component({
  selector: 'app-auth-layout',
  imports: [NgTemplateOutlet, Anchor, ChromeSkipLink, CookieSettingsButton, StorefrontAuthPage, TenantLogo, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './auth.html',
})
export class AuthLayout {
  /** The page inside: this is drawn from code (`UiDynamic`), never as a tag. */
  readonly slotTemplates = input.required<SlotMap>();

  private readonly config = useRuntimeConfig();
  private readonly tenantStore = useTenantStore();
  protected readonly appTitle = computed(() => this.tenantStore.storeName() || (this.config.public.appTitle as string));
}
