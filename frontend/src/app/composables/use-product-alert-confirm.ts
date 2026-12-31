import { signal } from '@angular/core';
import type { ProductAlertKindEnum } from '@shared/openapi/types.gen';
import { $api } from '@app/utils/api';
import { describeApiError } from '@app/utils/api-error';

/** Where the product alert confirmation stands. */
export type ProductAlertConfirmPhase = 'idle' | 'confirmed' | 'expired' | 'invalid' | 'failed';

/**
 * Starting a guest's product alert from the link in the email, apart from
 * its drawing (`Storefront/ProductAlertConfirm` and the tenants' own).
 *
 * Opening the link starts NOTHING: mail providers and link scanners
 * prefetch URLs in messages, and a GET that confirmed would subscribe
 * people who never clicked. The visitor presses the button, and
 * `confirm()` POSTs the token (`/api/products/alerts/confirm/<token>`,
 * `backend/app/api/products/alerts.py`).
 * Django then answers 200 (`confirmed`, with the `kind` of alert it
 * started), 410 (the week-long link has `expired`) or 400 (`invalid`:
 * unknown, tampered, or the alert is no longer pending); anything else is `failed`. One press
 * at a time (`confirming`).
 */
export function useProductAlertConfirm(options: { token: () => string }) {
  const phase = signal<ProductAlertConfirmPhase>('idle');
  const confirming = signal(false);
  const kind = signal<ProductAlertKindEnum>('restock');

  async function confirm() {
    if (confirming()) return;
    confirming.set(true);
    try {
      const response = await $api(`/api/products/alerts/confirm/${encodeURIComponent(options.token())}`, {
        method: 'POST',
      });
      kind.set(response.kind);
      phase.set('confirmed');
    } catch (error) {
      const { status } = describeApiError(error);
      phase.set(status === 410 ? 'expired' : status === 400 ? 'invalid' : 'failed');
    } finally {
      confirming.set(false);
    }
  }

  return { phase, confirming, kind, confirm };
}
