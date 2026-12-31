import { useApp } from '@core/app-context';
import { onErrorCaptured } from '@core/error-capture';
import type { LostPart } from '@core/lazy-component';
import { isServer } from '@core/platform';
import { isChunkLoadError, serializeClientError } from '@app/utils/client-errors';

/**
 * Keeps the page in front of the visitor when a script one part of it needs
 * cannot be downloaded. The server already rendered that
 * part, and its markup stays in place (`UiDynamic`). Without this boundary the
 * failure would replace the whole readable page with the error page, as every
 * other failure while the page starts still does.
 *
 * Mounted in `app.ts`, the one ancestor of every layout, page body, chrome
 * part and page-builder section (each an `asyncComponent`: `variant-registry.ts`,
 * `component-registry.ts`), and around each section (`page-section/body.ts`),
 * whose own error boundary would otherwise take this error for the section's
 * and remove it. Any other error boundary needs one inside it too
 * (`chunk-failure-boundary.ts`). Browser only: on the server a script that
 * cannot be imported is a broken image and must fail.
 *
 * Nothing is lost by stopping it here: `fetchScript` tells of it through
 * `app:chunkError`, which reloads the page once, or tells the visitor that a
 * part is missing (`plugins/chunk-reload.ts`, which hears here where that part
 * is), and which `plugins/error-reporting.ts` logs.
 */
export function useChunkFailureBoundary() {
  if (isServer) return;
  const nuxtApp = useApp();
  onErrorCaptured((error, part, place) => {
    if (!isChunkLoadError(serializeClientError(error))) return;
    if (place === 'load' && part) void nuxtApp.callHook('page:part-lost', part as LostPart);
    return false;
  });
}
