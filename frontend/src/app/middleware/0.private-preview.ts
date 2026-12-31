import { isServer } from '@core/platform';
import { defineGuard, navigateTo } from '@core/routing/navigation';
import { privatePreviewOf } from '@shared/utils/private-preview';
import { usePrivatePreview } from '@app/composables/use-builder-canvas';
import { useGatedRoute } from '@app/composables/use-gated-route';
import { pageError } from '@app/utils/page-error';

/**
 * A private page's preview (`PRIVATE_PAGES`) is a document of its own: what keeps
 * the person out of it is set up as it loads. Its address is an alias of the real
 * page, so inside the store's app it would be that page, with the person on it:
 * a link that leads there loads the document instead.
 *
 * A store without the features of the page has no preview of it either. The page
 * may be there all the same: an order's confirmation outlives the store's cart.
 */
export default defineGuard((to) => {
  if (!privatePreviewOf(to.path)) return;
  if (!useGatedRoute(to.path)()) throw pageError({ status: 404 });
  if (isServer || usePrivatePreview()) return;
  return navigateTo(to.fullPath, { external: true });
});
