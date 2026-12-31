import type { AppError } from '@core/async-data';
import { createError } from '@core/error';
import { isClient } from '@core/platform';

/**
 * The error a page answers with when it has nothing to show: the store's error
 * page takes its place. Every page and every route middleware makes its own
 * here.
 *
 * Fatal in the browser, where the error page shows for no other once the app
 * runs: a link inside the store to a product that is gone would leave the
 * header and the footer with nothing between them. Not on the server, which
 * shows any error of the first drawing.
 */
export function pageError(error: Partial<AppError>): AppError {
  return createError({ ...error, fatal: isClient });
}

/** What a backend under load answers of a page that may well be there: a request that took too long, or one too many. */
const COME_BACK = [408, 429];

/**
 * The same for a page whose record is not there: a 404 for one the store does
 * not have, which is what no `failure` says too, and a 503 when it could not be
 * read. A backend that is down must not look like a page that is gone: a
 * crawler drops a 404, and `error.ts` tries a 5xx once more. Neither must one
 * that asked us to come back (`COME_BACK`), and a read that got no answer has no
 * status: a 503 as well. `failure` stays its cause, by which
 * the browser's report tells the visitor's connection from a fault of ours
 * (`client-errors.ts`).
 */
export function missingPageError(t: (key: string) => string, failure?: { status?: number } | null): AppError {
  const status = failure ? (failure.status ?? 503) : 404;
  return status >= 500 || COME_BACK.includes(status)
    ? pageError({ status: 503, message: t('error.service.unavailable'), cause: failure })
    : pageError({ status: 404, message: t('error.page.not.found') });
}
