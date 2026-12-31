import { Component, computed, input, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { nextRender } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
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
  selector: 'app-storefront-product-alert-confirm',
  imports: [UiButton, UiContainer, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './product-alert-confirm.html',
})
export class StorefrontProductAlertConfirm {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly headingRef = viewChild<ElementRef<HTMLElement>>('headingRef');
  private readonly heading = computed(() => this.headingRef()?.nativeElement);
  private readonly failureRef = viewChild<ElementRef<HTMLElement>>('failureRef');
  private readonly failure = computed(() => this.failureRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Storefront/ProductAlertConfirm', MESSAGES);
  private readonly route = useRoute();
  protected readonly localePath = useLocalePath();
  protected readonly productAlertConfirm = useProductAlertConfirm({ token: () => this.route.params.token });

  constructor() {
    useSeoMeta({
      title: () => this.i18n.t('title'),
    });
  }

  protected async confirm() {
    await this.productAlertConfirm.confirm();
    await this.settleFocus();
  }

  private async settleFocus() {
    await nextRender();
    const target = this.productAlertConfirm.phase() === 'failed' ? this.failure() : this.heading();
    target?.focus();
  }
}
