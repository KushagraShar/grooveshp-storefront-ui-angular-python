import { Component, input } from '@angular/core';
import { useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { WebsideAccountAreaPageWrapper } from '@app/components/variants/webside/account-area/page/wrapper';
import { WebsidePageTitle } from '@app/components/variants/webside/page/title';
import { useEmailUnsubscribe } from '@app/composables/use-email-unsubscribe';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './email-unsubscribe.i18n';

/**
 * The page a marketing email's unsubscribe link opens.
 *
 * Opening the link unsubscribes NOBODY: mail providers and link scanners
 * prefetch URLs in messages. The visitor presses the button, which POSTs
 * the token (`backend/app/api/emails.py`). Django
 * then answers 200 (opted out) or 400 (invalid, expired or another
 * store's link).
 */
@Component({
  selector: 'app-webside-storefront-email-unsubscribe',
  imports: [UiButton, UiCard, UiIcon, WebsideAccountAreaPageWrapper, WebsidePageTitle],
  host: { 'data-host': '' },
  templateUrl: './email-unsubscribe.html',
})
export class WebsideStorefrontEmailUnsubscribe {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/EmailUnsubscribe', MESSAGES);
  private readonly route = useRoute();
  protected readonly localePath = useLocalePath();
  protected readonly emailUnsubscribe = useEmailUnsubscribe({ token: () => this.route.params.token });

  constructor() {
    useSeoMeta({
      title: () => this.i18n.t('title'),
    });
  }
}
