import { computed, signal } from '@angular/core';
import { useMounted, useShare } from '@core/browser';
import { useCookie } from '@core/cookie';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { watchEffect } from '@core/reactivity';
import { REFERRAL_COOKIE } from '@shared/constants/referral';
import { referralTerms } from '@shared/utils/referral';
import { useCopy } from './use-copy';
import { useLoyalty } from './use-loyalty';
import { useStoreFeature } from './use-store-feature';
import { useStoreSettings } from './use-store-settings';

/**
 * What the store pays for an invitation, or `null` while rewards are off
 * (`referralTerms`, Django's rule over the loyalty feature and the public
 * settings).
 */
export function useReferralTerms() {
  const loyaltyOn = useStoreFeature('loyalty');
  const { values } = useStoreSettings();
  return computed(() => referralTerms(values(), loyaltyOn()));
}

/**
 * The terms of the invitation this browser arrived with
 * (`backend/app/middleware/referral.py` keeps it), for the sign-up page to say
 * it applies; `null` without one, and while rewards are off.
 *
 * A kept invitation the store no longer rewards is dropped here, so the
 * signup does not send it. Settings that cannot be read say nothing about
 * the reward, and leave it.
 */
export function useReferralInvitation() {
  const terms = useReferralTerms();
  const { values } = useStoreSettings();
  const code = useCookie(REFERRAL_COOKIE);
  if (isClient) {
    watchEffect(() => {
      if (code() && values() && !terms()) code.set(null);
    });
  }
  return computed(() => (code() ? terms() : null));
}

/**
 * The signed-in shopper's referral card: the terms, their code, share link and
 * what it has earned, copying and the device's share sheet. One per page, for
 * the loyalty page of every design.
 *
 * Asked only while the store pays for referrals; Django's 404 (switched off
 * since the settings were read) hides the card like the store paying nothing.
 */
export function useReferral() {
  const terms = useReferralTerms();
  const { fetchReferral } = useLoyalty();
  const { data: summary, status, error, refresh } = fetchReferral(() => terms() !== null);

  const visible = computed(() => terms() !== null && error()?.statusCode !== 404);

  /** Which sides the store pays, for the sentence that says so. */
  const payee = computed(() => {
    if (!terms()) return null;
    return terms()!.referrerPoints ? 'both' : 'friend';
  });

  const { copy, copied } = useCopy();
  const lastCopied = signal<'code' | 'link' | null>(null);
  async function copyValue(what: 'code' | 'link') {
    const value = what === 'code' ? summary()?.code : summary()?.shareUrl;
    if (!value) return;
    if (await copy(value, { reveal: true })) lastCopied.set(what);
  }

  const { share, isSupported } = useShare();
  // `navigator.share` is unknown to the server render.
  const mounted = useMounted();
  const canShare = computed(() => mounted() && isSupported());
  async function shareLink(text: { title: string; text: string }) {
    if (!summary()) return;
    try {
      await share({ ...text, url: summary()!.shareUrl });
    } catch (shareError) {
      // Closing the share sheet rejects too: nothing went wrong.
      if (shareError instanceof DOMException && shareError.name === 'AbortError') return;
      log.warn({ action: 'referral:share-failed', error: shareError });
    }
  }

  return {
    terms,
    payee,
    visible,
    summary,
    // `idle` too: the server renders before the browser asks.
    loading: computed(() => status() === 'idle' || status() === 'pending'),
    error,
    refresh,
    copied: computed(() => (copied() ? lastCopied() : null)),
    copyValue,
    canShare,
    shareLink,
  };
}
