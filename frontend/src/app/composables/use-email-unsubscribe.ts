import { signal } from '@angular/core';
import { $api } from '@app/utils/api';
import { describeApiError } from '@app/utils/api-error';

/** Where the marketing-email unsubscribe stands. */
export type EmailUnsubscribePhase = 'idle' | 'unsubscribed' | 'invalid' | 'failed';

/**
 * What a press stops: `type` is the kind of email the link came from,
 * `all` is every marketing email of the store.
 */
export type EmailUnsubscribeScope = 'type' | 'all';

/**
 * Opting out of a store's marketing email from the link in a message,
 * apart from its drawing (`Storefront/EmailUnsubscribe` and the tenants' own).
 *
 * Opening the link unsubscribes NOBODY: mail providers and link scanners
 * prefetch URLs in messages. The visitor presses one of two buttons, and
 * `unsubscribe(scope)` POSTs the token: `type` to
 * `/api/emails/unsubscribe/<token>`, `all` to
 * `/api/emails/unsubscribe/<token>/all` (`backend/app/api/emails.py`). Django
 * then answers
 * 200 (`unsubscribed`, idempotent; `scope` says which one went through) or
 * 400 (`invalid`: invalid, expired or another store's link); anything else
 * is `failed`. One press at a time across both buttons: `pending` names the
 * scope in flight, so its button spins and the other waits.
 */
export function useEmailUnsubscribe(options: { token: () => string }) {
  const phase = signal<EmailUnsubscribePhase>('idle');
  const scope = signal<EmailUnsubscribeScope>('type');
  const pending = signal<EmailUnsubscribeScope | null>(null);

  async function unsubscribe(requested: EmailUnsubscribeScope) {
    if (pending()) return;
    pending.set(requested);
    try {
      const token = encodeURIComponent(options.token());
      await $api(requested === 'all' ? `/api/emails/unsubscribe/${token}/all` : `/api/emails/unsubscribe/${token}`, {
        method: 'POST',
      });
      scope.set(requested);
      phase.set('unsubscribed');
    } catch (error) {
      const { status } = describeApiError(error);
      phase.set(status === 400 ? 'invalid' : 'failed');
    } finally {
      pending.set(null);
    }
  }

  return { phase, scope, pending, unsubscribe };
}
