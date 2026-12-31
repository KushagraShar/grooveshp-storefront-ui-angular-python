import { isServer } from '@core/platform';
import { defineGuard, navigateTo } from '@core/routing/navigation';
import { BUILDER_SHARE_PAGE_QUERY } from '@shared/constants/builder-editor';
import { localeFromPath } from '@shared/i18n/locale-from-path';
import { isPrivatePageKey } from '@shared/utils/private-preview';
import { layoutRecordKind } from '@shared/utils/static-layout-routes';
import { loadBuilderSharePreview } from '@app/composables/use-builder-canvas';
import { useBuilderPreviewRecord } from '@app/composables/use-builder-preview-record';
import { pageError } from '@app/utils/page-error';

/** The page a shared link of the page builder shows, read before it is drawn. */
export default defineGuard(async (to) => {
  const { token = '', page } = to.params;
  if (!page) {
    const { [BUILDER_SHARE_PAGE_QUERY]: named, ...query } = to.query;
    const slug = typeof named === 'string' && named ? named : 'home';
    // eslint-disable-next-line no-restricted-syntax -- the link's own path, its language with it
    return navigateTo({ path: `${to.path}/${encodeURIComponent(slug)}`, query }, { replace: true });
  }
  const locale = localeFromPath(to.path);
  // No link shows a page that is somebody's own.
  if (isPrivatePageKey(page)) throw pageError({ status: 404 });
  // Beside the link, not after it: the page takes this answer.
  if (isServer) useBuilderPreviewRecord(layoutRecordKind(page), locale);
  // Read BEFORE the layout draws: the header and footer call `useNavigation`, which reads `useBuilderCanvasPreview`. Set by the
  // page, it would come after the navbar was drawn with the published menu, while the browser takes over with the preview.
  await loadBuilderSharePreview(token, page, locale);
});
