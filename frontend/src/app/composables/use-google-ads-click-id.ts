import { isClient } from '@core/platform';
import type { LocationQuery } from '@core/routing/route-location';
import {
  GOOGLE_ADS_CLICK_ID_KINDS,
  GOOGLE_ADS_CLICK_ID_PATTERN,
  GOOGLE_ADS_CLICK_ID_TTL_MS,
} from '@shared/constants/google-tracking';
import type { GoogleAdsClickIdKind } from '@shared/constants/google-tracking';
import type { GoogleAdsContextRequest } from '@shared/openapi/types.gen';
import { useCookieControl } from './use-cookie-control';
import { useStorageConsent } from './use-storage-consent';

/**
 * First-party store for Google Ads click ids (`gclid`, `gbraid`, `wbraid`),
 * read from the landing URL and forwarded on order creation as `googleAds`
 * (`GoogleAdsContextRequest`).
 *
 * Follows Google's "capture and store the GCLID" guide
 * (support.google.com/google-ads/answer/7012522):
 * - accepts `gclid` only when `gclsrc` is absent/empty or contains `aw`;
 *   `gbraid` and `wbraid` have no `gclsrc` constraint;
 * - stores `{ kind, value, at }` in `localStorage` for 90 days
 *   (`GOOGLE_ADS_CLICK_ID_TTL_MS`), newest click wins;
 * - never reads Google's `_gcl_*` cookies (format unpublished);
 * - drops values that fail Django's `GOOGLE_ADS_CLICK_ID_PATTERN` without
 *   trimming or repairing them;
 * - stores and reads ONLY when `ad_storage` consent is granted, and removes
 * the stored entry when consent is withdrawn (`app/plugins/attribution.ts`).
 */

const STORAGE_KEY = 'google-ads-click-id';

export interface StoredGoogleAdsClickId {
  kind: GoogleAdsClickIdKind;
  value: string;
  at: number;
}

function firstString(value: LocationQuery[string] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw : undefined;
}

function isClickIdKind(value: unknown): value is GoogleAdsClickIdKind {
  return typeof value === 'string' && (GOOGLE_ADS_CLICK_ID_KINDS as readonly string[]).includes(value);
}

function extractClickId(query: LocationQuery): { kind: GoogleAdsClickIdKind; value: string } | null {
  const gclsrc = firstString(query.gclsrc);
  const gclsrcAllowsGclid = !gclsrc || gclsrc.includes('aw');

  for (const kind of GOOGLE_ADS_CLICK_ID_KINDS) {
    if (kind === 'gclid' && !gclsrcAllowsGclid) continue;
    const value = firstString(query[kind]);
    if (value && GOOGLE_ADS_CLICK_ID_PATTERN.test(value)) {
      return { kind, value };
    }
  }
  return null;
}

function removeStored(): void {
  if (!isClient) return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked (private mode, SecurityError): nothing to remove.
  }
}

function readStored(): StoredGoogleAdsClickId | null {
  if (!isClient) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const { kind, value, at } = parsed as Record<string, unknown>;
    if (!isClickIdKind(kind)) return null;
    if (typeof value !== 'string' || !GOOGLE_ADS_CLICK_ID_PATTERN.test(value)) return null;
    if (typeof at !== 'number' || !Number.isFinite(at)) return null;
    if (Date.now() - at > GOOGLE_ADS_CLICK_ID_TTL_MS) {
      removeStored();
      return null;
    }
    return { kind, value, at };
  } catch {
    return null;
  }
}

function writeStored(entry: StoredGoogleAdsClickId): void {
  if (!isClient) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // Storage blocked (private mode, quota): checkout is unaffected.
  }
}

export function useGoogleAdsClickId() {
  const { cookiesEnabledIds } = useCookieControl();
  const adConsent = useStorageConsent('ad_storage');

  const hasAdConsent = (): boolean => adConsent();

  /** Capture a click id from the landing query if ad consent is granted. */
  const capture = (query: LocationQuery): void => {
    if (!isClient || !hasAdConsent()) return;
    const extracted = extractClickId(query);
    if (!extracted) return;
    writeStored({ ...extracted, at: Date.now() });
  };

  /** Read the stored, unexpired click id when ad consent is granted, or null. */
  const read = (): StoredGoogleAdsClickId | null => {
    if (!isClient || !hasAdConsent()) return null;
    return readStored();
  };

  /** Build the `googleAds` order-create payload, or undefined without consent or id. */
  const getContext = (): GoogleAdsContextRequest | undefined => {
    const stored = read();
    if (!stored) return undefined;
    const enabled = cookiesEnabledIds() ?? [];
    return {
      [stored.kind]: stored.value,
      adUserData: enabled.includes('ad_user_data'),
      adPersonalization: enabled.includes('ad_personalization'),
    };
  };

  /**
   * Remove a stored click id past its 90 days, so none outlives them on the
   * device of a shopper who does not check out (`readStored` removes an
   * expired entry as it reads it).
   */
  const dropExpired = (): void => {
    readStored();
  };

  /** Remove any stored click id (called when ad consent is absent or withdrawn). */
  const clear = (): void => {
    removeStored();
  };

  return { capture, read, getContext, dropExpired, clear };
}
