import { Component, computed, input, output, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { onMounted } from '@core/lifecycle';
import { navigateTo } from '@core/routing/navigation';
import { useRoute } from '@core/routing/router';
import { UiButton } from '@ui/button/button';
import { cx } from '@ui/core/tv';
import { useToast } from '@ui/toast/use-toast';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useWaitCountdown } from '@app/composables/use-wait-countdown';
import { useTenantStore } from '@app/stores/tenant';
import { returnPath } from '@app/utils/auth';
import { formatCountdown } from '@app/utils/countdown';
import {
  dailyLimitOf,
  handleAllAuthClientError,
  isConflictClientError,
  isRateLimitedClientError,
} from '@app/utils/error';
import type { DailyLimit } from '@app/utils/error';
import { MESSAGES } from './resend-code.i18n';

/**
 * "Didn't get it? Send the code again", for the pages that wait on an
 * emailed code.
 *
 * The countdown is the store's published cooldown
 * (`TenantConfig.codeResendCooldownSeconds`), started when the page opens
 * because a code has just been sent. A tenant that publishes none gets no
 * timer but keeps the action: Django is the one that refuses a resend, so
 * hiding the way to ask would only strand the shopper whose mail did not
 * arrive. A 429 asks them to wait; a 409 means there is no code left to
 * send, so they go back to the step that issues one. A daily limit of the
 * address is the page's to show (`limited`).
 *
 * The button is never `disabled` (nor `loading`, which disables it): that
 * drops keyboard focus to the page the moment it is pressed. It is
 * `aria-disabled` and ignores the click instead, and a polite live region
 * says once, when the wait is over, that a new code can be asked for —
 * never on every tick.
 */
@Component({
  selector: 'app-auth-resend-code',
  imports: [UiButton],
  host: { 'data-host': '' },
  templateUrl: './resend-code.html',
})
export class AuthResendCode {
  /** Asks the API for the code again. */
  readonly send = input.required<() => Promise<unknown>>();

  /** The step that issues a first code, for when nothing can be resent. */
  readonly startOver = input.required<
    'account-login-code' | 'account-signup' | 'account-reauthenticate-code' | 'account-email'
  >();

  readonly sent = output<void>();
  readonly limited = output<DailyLimit>();

  protected readonly formatCountdown = formatCountdown;
  protected readonly cx = cx;

  protected readonly i18n = useStoreI18n('components/Auth/ResendCode', MESSAGES);
  private readonly toast = useToast();
  private readonly localePath = useLocalePath();

  // Links between auth pages keep the destination the shopper came with.
  private readonly authLinks = useAuthLinks();

  private readonly tenantStore = useTenantStore();
  private readonly cooldown = computed(() => this.tenantStore.codeResendCooldownSeconds() ?? 0);
  protected readonly ready = signal(false);

  protected readonly waitCountdown = useWaitCountdown(this.cooldown(), {
    onComplete: () => {
      this.ready.set(true);
    },
  });

  protected readonly sending = signal(false);
  protected readonly locked = computed(() => this.waitCountdown.remaining() > 0 || this.sending());

  constructor() {
    onMounted(() => this.restart());
  }

  /** Starts the wait, for a code that was just sent. */
  private restart() {
    this.ready.set(false);
    if (this.cooldown() > 0) this.waitCountdown.start(this.cooldown());
  }

  // A re-authentication page is no sign-in page: its way back carries the
  // destination the shopper came with in `next`, as its other links do. The
  // email addresses are an account page, with no destination to carry.
  private startOverLink() {
    const page = this.startOver();
    if (page === 'account-email') return { name: page };
    if (page !== 'account-reauthenticate-code') return this.authLinks.authLink(page);
    const next = returnPath(useRoute().query.next);
    return { name: page, query: next ? { next } : undefined };
  }

  protected async onResend() {
    if (this.locked()) return;
    this.sending.set(true);
    try {
      await this.send()();
      this.toast.add({
        title: this.i18n.t('sent'),
        color: 'success',
        icon: 'i-lucide-circle-check',
      });
      this.restart();
      this.sent.emit();
    } catch (error) {
      if (isConflictClientError(error)) {
        this.toast.add({
          title: this.i18n.t(this.startOver() === 'account-email' ? 'start_over_email' : 'start_over'),
          color: 'warning',
        });
        await navigateTo(this.localePath(this.startOverLink()));
        return;
      }
      const limit = dailyLimitOf(error);
      if (limit) {
        this.limited.emit(limit);
        return;
      }
      if (isRateLimitedClientError(error)) {
        this.toast.add({ title: this.i18n.t('wait'), color: 'warning' });
        this.restart();
        return;
      }
      handleAllAuthClientError(error);
    } finally {
      this.sending.set(false);
    }
  }
}
