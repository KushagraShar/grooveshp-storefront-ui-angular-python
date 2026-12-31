import { Component, computed, input, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useSeoMeta } from '@core/head';
import { useLocalePath } from '@core/i18n';
import { nextRender } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { UiButton } from '@ui/button/button';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { useNewsletterConfirm } from '@app/composables/use-newsletter-confirm';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './newsletter-confirm.i18n';

/**
 * The page a newsletter confirmation email links to.
 *
 * Opening the link confirms NOTHING: mail providers and link scanners
 * prefetch URLs in messages, and a GET that confirmed would subscribe
 * people who never clicked. The visitor presses the button, which
 * POSTs the token (`backend/app/api/subscriptions.py`).
 * Django then answers 200 (confirmed), 410 (the week-long link has
 * expired) or 400 (unknown or already used).
 */
@Component({
  selector: 'app-storefront-newsletter-confirm',
  imports: [UiButton, UiContainer, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './newsletter-confirm.html',
})
export class StorefrontNewsletterConfirm {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly headingRef = viewChild<ElementRef<HTMLElement>>('headingRef');
  private readonly heading = computed(() => this.headingRef()?.nativeElement);
  private readonly failureRef = viewChild<ElementRef<HTMLElement>>('failureRef');
  private readonly failure = computed(() => this.failureRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Storefront/NewsletterConfirm', MESSAGES);
  private readonly route = useRoute();
  protected readonly localePath = useLocalePath();
  protected readonly userSession = useUserSession();
  protected readonly newsletterConfirm = useNewsletterConfirm({ token: () => this.route.params.token });

  constructor() {
    useSeoMeta({
      title: () => this.i18n.t('title'),
    });
  }

  protected async confirm() {
    await this.newsletterConfirm.confirm();
    await this.settleFocus();
  }

  private async settleFocus() {
    await nextRender();
    const target = this.newsletterConfirm.phase() === 'failed' ? this.failure() : this.heading();
    target?.focus();
  }
}
