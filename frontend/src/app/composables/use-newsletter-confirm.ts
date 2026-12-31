import { signal } from '@angular/core';
import { $api } from '@app/utils/api';
import { describeApiError } from '@app/utils/api-error';

/** Where the newsletter confirmation stands. */
export type NewsletterConfirmPhase = 'idle' | 'confirmed' | 'expired' | 'invalid' | 'failed';

/**
 * Confirming a newsletter subscription from the link in the email, apart
 * from its drawing (`Storefront/NewsletterConfirm` and the tenants' own).
 *
 * Opening the link confirms NOTHING: mail providers and link scanners
 * prefetch URLs in messages, and a GET that confirmed would subscribe
 * people who never clicked. The visitor presses the button, and
 * `confirm()` POSTs the token (`/api/subscriptions/confirm/<token>`,
 * `backend/app/api/subscriptions.py`).
 * Django then answers 200 (`confirmed`, with the `topic`), 410 (the
 * week-long link has `expired`) or 400 (`invalid`: unknown or already
 * used); anything else is `failed`. One press at a time (`confirming`).
 */
export function useNewsletterConfirm(options: { token: () => string }) {
  const phase = signal<NewsletterConfirmPhase>('idle');
  const confirming = signal(false);
  const topic = signal('');

  async function confirm() {
    if (confirming()) return;
    confirming.set(true);
    try {
      const response = await $api(`/api/subscriptions/confirm/${encodeURIComponent(options.token())}`, {
        method: 'POST',
      });
      topic.set(response?.topic ?? '');
      phase.set('confirmed');
    } catch (error) {
      const { status } = describeApiError(error);
      phase.set(status === 410 ? 'expired' : status === 400 ? 'invalid' : 'failed');
    } finally {
      confirming.set(false);
    }
  }

  return { phase, confirming, topic, confirm };
}
