import type { ClickIdsEnum } from '@shared/openapi/types.gen';
import { REFERRAL_PARAM } from './referral';

/**
 * The query params an ad or a campaign appends to a landing URL: they say
 * where the visitor came from, never what the page shows.
 *
 * One list, three readers that must agree:
 *
 * - `useOrderAttribution` records WHICH click ids were on the landing URL
 *   (`CLICK_ID_PARAMS`, exactly Django's `ClickIdsEnum`).
 * - The backend's page cache leaves them out of its key and out of the SSR
 *   render (`backend/app/gateway/pages.py`).
 * - The browser's router starts from the browser's own address, not the
 *   one the page was rendered for, so the consent-gated pixels read them.
 *
 * Add a param here only if no page, filter or redirect reads it: it
 * stops reaching the server render, and every URL differing only in it
 * becomes ONE cache entry. The browser still has it.
 */

/**
 * The click-id params whose presence an order records. A `Record` over
 * the generated enum, so a param added or dropped on either side fails
 * the type check instead of drifting.
 */
export const CLICK_ID_PARAMS: Record<ClickIdsEnum, true> = {
  gclid: true,
  gbraid: true,
  wbraid: true,
  msclkid: true,
  ttclid: true,
  twclid: true,
  li_fat_id: true,
  epik: true,
  fbclid: true,
};

/**
 * Google Ads' auto-tagging marker, sent next to `gclid`, and `ref`, which
 * names who sent the visitor. A store that pays referrals takes `ref` off the
 * address before this (`backend/app/middleware/referral.py`); elsewhere no page
 * reads it, and it must not reach a cached render.
 */
const OTHER_TRACKING_PARAMS: readonly string[] = ['gad_source', REFERRAL_PARAM];

/** Every `utm_*` tag (source, medium, campaign, term, content, id). */
export const UTM_PARAM_PREFIX = 'utm_';

export const TRACKING_PARAMS: ReadonlySet<string> = new Set([
  ...Object.keys(CLICK_ID_PARAMS),
  ...OTHER_TRACKING_PARAMS,
]);
