import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useRuntimeConfig } from '@core/runtime-config';
import { UiButton } from '@ui/button/button';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { Anchor } from '@app/components/anchor';
import { TenantLogo } from '@app/components/tenant/logo';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './checkout-header.i18n';

@Component({
  selector: 'app-webside-chrome-checkout-header',
  imports: [Anchor, TenantLogo, UiAttrs, UiButton, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './checkout-header.html',
})
export class WebsideChromeCheckoutHeader {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Chrome/CheckoutHeader', MESSAGES);
  protected readonly localePath = useLocalePath();
  private readonly config = useRuntimeConfig();
  private readonly tenantStore = useTenantStore();
  protected readonly appTitle = computed(() => this.tenantStore.storeName() || (this.config.public.appTitle as string));
}
