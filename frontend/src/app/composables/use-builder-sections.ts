import { computed } from '@angular/core';
import { useApp } from '@core/app-context';
import { useI18n } from '@core/i18n';
import { useRequestEvent } from '@core/request';
import { BUILDER_PAGE_DATA } from '@shared/constants/builder';
import type { BuilderPage, BuilderPageResponse } from '@shared/types/builder';
import { markDegradedRender } from '@shared/utils/degraded-render';
import { keepIconDrawings } from '@app/utils/icon-drawings';
import { providePageSections } from '@app/utils/page-sections';
import { useApi } from './use-api';
import { builderCanvasPage, useBuilderCanvasPreview, useBuilderSurface } from './use-builder-canvas';
import { providePageTrail } from './use-page-trail';

/**
 * A page of the store as its published release has it: its sections, ready
 * for `PageSectionRenderer`. For bands under or around a page's own content (an
 * article's, a product's), whose head is that page's; a page that LEADS its
 * route takes its SEO copy too (`useBuilderPage`).
 *
 * `page` is `null` when the store has not built the page (the route answers
 * `{ page: null }` for that, which is not an error); a backend outage sets
 * `error` instead. Callers that must tell a page that does not exist from
 * one that cannot be fetched read both. A page that goes on without its
 * sections, or without what one of them shows, because a read failed is a
 * fallback, and no cache keeps it (`markDegradedRender`): one failed read
 * left them off for as long as the page was cached.
 *
 * `await` is load-bearing, not stylistic: without it the read is still in
 * flight at the next statement, so a caller that branches on `page` or `error`
 * right after the call would read `null` on every server render. `hold: false`
 * is for the one page that must not wait in the browser, the one that says an
 * address is not there: it is drawn at once and takes its sections when they
 * come.
 *
 * `within` is how long, in milliseconds, a page that has a look of its own
 * without its document waits for it, on the server as in the browser: past it
 * the read has failed, and the page stays as it is without.
 */
export async function useBuilderSections(
  pageKey: string,
  { hold = true, within }: { hold?: boolean; within?: number } = {},
) {
  // The page's props are resolved per language by Django, so the language
  // has to travel with the request AND be part of the payload key, or /en
  // reuses the Greek copy cached under a language-less key.
  const { locale } = useI18n();
  // The PAGE's event: the read below is a request of its own on the server,
  // so a mark set in its route would never reach the page's caches.
  const event = useRequestEvent();
  const nuxtApp = useApp();
  const request = useApi<BuilderPageResponse>(`/api/builder/pages/${pageKey}`, {
    key: () => `${BUILDER_PAGE_DATA}${pageKey}-${locale()}`,
    transform: (answer) => {
      keepIconDrawings(nuxtApp, answer.page?.icons);
      return answer;
    },
    ...(within !== undefined && { timeout: within }),
  });
  // On the editor's preview, and on a share link, the page is the one being edited (or shared), once the
  // preview has drawn it (`useBuilderCanvasPreview`). Until then it is the
  // published page, or an empty one: a page the store has not published
  // yet is still drawn there, never answered as a 404.
  const preview = useBuilderCanvasPreview();
  const surface = useBuilderSurface();
  const canvas = surface === 'canvas' || surface === 'share';
  const page = computed<BuilderPage | null>(() =>
    canvas
      ? (builderCanvasPage(preview(), pageKey) ?? request.data()?.page ?? { sections: [] })
      : (request.data()?.page ?? null),
  );
  const sections = computed(() => page()?.sections ?? []);

  // Before the wait: what is provided after one is lost where several reads are waited for together.
  providePageSections(() => sections());
  const trail = providePageTrail(() => page(), pageKey);

  const { data, status, error } = hold ? await request : request;
  if (event && (error() || data()?.page?.readFailed)) markDegradedRender(event);

  return { page, sections, trail, status, error };
}
