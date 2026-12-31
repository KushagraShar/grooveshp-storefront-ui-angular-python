import { definePlugin } from '@core/app-context';
import { injectHead } from '@core/head';
import { BUILDER_SHARE_ROUTE } from '@shared/constants/builder-editor';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { useFirstScript } from '@app/composables/use-first-script';
import { hideAddressTags } from '@app/utils/seo-head';
import { keepShareFrame } from '@app/utils/share-frame';

/**
 * A share-preview link names its address to nobody: the path carries the
 * link's token. The canonical, the hreflang alternates and `og:url` are
 * taken out of the head (`hideAddressTags`) whatever produced them; the page a
 * link leads to is told the store's origin alone, as from every page
 * (`strict-origin`, `setupHeadDefaults` in `core/head.ts`). The page is noindex
 * either way (`app/pages/builder-preview/token.ts`).
 *
 * Its first script keeps the page in a frame that shows it (`keepShareFrame`).
 *
 * Only on that surface, so no store page pays for it.
 */
export default definePlugin({
  name: 'builder-share-head',
  setup() {
    if (useBuilderSurface() !== 'share') return;
    hideAddressTags(injectHead());
    useFirstScript(keepShareFrame, BUILDER_SHARE_ROUTE);
  },
});
