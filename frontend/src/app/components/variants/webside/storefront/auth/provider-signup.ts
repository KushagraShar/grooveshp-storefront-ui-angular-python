import { Component, input } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { UiButton } from '@ui/button/button';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { WebsideAccountProviderSignup } from '@app/components/variants/webside/account/provider-signup';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { WebsidePageWrapper } from '@app/components/variants/webside/page/wrapper';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './provider-signup.i18n';

@Component({
  selector: 'app-webside-storefront-auth-provider-signup',
  imports: [UiButton, WebsideAccountProviderSignup, WebsidePageTitle, WebsidePageWrapper],
  host: { 'data-host': '' },
  templateUrl: './provider-signup.html',
})
export class WebsideStorefrontAuthProviderSignup {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/Auth/ProviderSignup', MESSAGES);
  protected readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  protected readonly authLinks = useAuthLinks();
}
