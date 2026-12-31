import { Component, computed, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { RedirectToURLs } from '@shared/constants/index';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useProviderCallback } from '@app/composables/use-provider-callback';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './provider-callback.i18n';

@Component({
  selector: 'app-webside-storefront-auth-provider-callback',
  imports: [UiButton, WebsidePageTitle, WebsidePageWrapper],
  host: { 'data-host': '' },
  templateUrl: './provider-callback.html',
})
export class WebsideStorefrontAuthProviderCallback {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly String = String;
  protected readonly RedirectToURLs = RedirectToURLs;
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Auth/ProviderCallback', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();

  protected readonly providerCallback = useProviderCallback({
    outcome: (outcome) => this.i18n.t(`connect.${outcome}`),
  });

  protected readonly title = computed(() => {
    if (this.providerCallback.loading()) return this.i18n.t('title.loading');
    if (this.providerCallback.error()) return this.i18n.t('title.error');
    return '';
  });
}
