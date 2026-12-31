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
import { useProductAlertConfirm } from '@app/composables/use-product-alert-confirm';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './product-alert-confirm.i18n';

/**
 * The page a product alert confirmation email links to (a guest's
 * "notify me").
 *
 * Opening the link starts NOTHING: mail providers and link scanners
 * prefetch URLs in messages, and a GET that confirmed would subscribe
 * people who never clicked. The visitor presses the button, which
 * POSTs the token (`backend/app/api/products/alerts.py`).
 * Django then answers 200 (the alert has started, of a `kind`), 410 (the
 * week-long link has expired) or 400 (unknown, or the alert is no longer pending).
 */
@Component({
  selector: 'app-webside-storefront-product-alert-confirm',
  imports: [UiButton, UiCard, UiIcon, WebsideAccountAreaPageWrapper, WebsidePageTitle],
  host: { 'data-host': '' },
  templateUrl: './product-alert-confirm.html',
})
export class WebsideStorefrontProductAlertConfirm {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/variants/webside/Storefront/ProductAlertConfirm', MESSAGES);
  private readonly route = useRoute();
  protected readonly localePath = useLocalePath();
  protected readonly productAlertConfirm = useProductAlertConfirm({ token: () => this.route.params.token });

  constructor() {
    useSeoMeta({
      title: () => this.i18n.t('title'),
    });
  }
}
