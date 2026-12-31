import type { ContentPageDetail } from '@shared/openapi/types.gen';

/**
 * Response of the content-page route
 * (``backend/app/api/content_pages.py``).
 *
 * ``page`` is ``null`` when the tenant has no PUBLISHED ContentPage at
 * that slug. Django answers 404 — a page is a resource and "absent" is
 * its honest REST state — but for the storefront that is a documented
 * normal case: every tenant is seeded legal pages UNPUBLISHED, and
 * ``useLegalPage`` probes for them on every render of /terms-of-use,
 * /privacy-policy and /cookies-policy precisely so the merchant's own
 * text can win when it exists.
 *
 * Treating that probe as a failure costs twice over: a thrown 404
 * bypasses the route's SWR cache, so every SSR of those three pages
 * pays a Django round-trip, and each one logs a warning here and a
 * "Not Found" warning in Django — for a state that is not a fault. Real
 * errors then hide among them.
 *
 * The absent state travels inside an object for the same reason
 * ``PageConfigResponse`` does, so ``useFetch`` has an answer to keep and
 * a client navigation does not refetch.
 */
export interface ContentPageResponse {
  page: ContentPageDetail | null;
}
