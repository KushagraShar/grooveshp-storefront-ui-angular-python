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
import { useEmailUnsubscribe } from '@app/composables/use-email-unsubscribe';
import type { EmailUnsubscribeScope } from '@app/composables/use-email-unsubscribe';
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
  selector: 'app-storefront-email-unsubscribe',
  imports: [UiButton, UiContainer, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './email-unsubscribe.html',
})
export class StorefrontEmailUnsubscribe {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  private readonly headingRef = viewChild<ElementRef<HTMLElement>>('headingRef');
  private readonly heading = computed(() => this.headingRef()?.nativeElement);
  private readonly failureRef = viewChild<ElementRef<HTMLElement>>('failureRef');
  private readonly failure = computed(() => this.failureRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Storefront/EmailUnsubscribe', MESSAGES);
  private readonly route = useRoute();
  protected readonly localePath = useLocalePath();
  protected readonly emailUnsubscribe = useEmailUnsubscribe({ token: () => this.route.params.token });

  constructor() {
    useSeoMeta({
      title: () => this.i18n.t('title'),
    });
  }

  protected async unsubscribe(requested: EmailUnsubscribeScope) {
    await this.emailUnsubscribe.unsubscribe(requested);
    await this.settleFocus();
  }

  private async settleFocus() {
    await nextRender();
    const target = this.emailUnsubscribe.phase() === 'failed' ? this.failure() : this.heading();
    target?.focus();
  }
}
