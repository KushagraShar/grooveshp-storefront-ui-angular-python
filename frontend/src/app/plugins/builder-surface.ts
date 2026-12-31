import { definePlugin } from '@core/app-context';
import { isServer } from '@core/platform';
import type { BuilderSurface } from '@shared/types/builder-editor';
import { builderSurfaceOf } from '@shared/utils/builder-editor';
import { privatePreviewOf } from '@shared/utils/private-preview';
import type { PrivatePageKey } from '@shared/utils/private-preview';

/**
 * Whether this page is the page builder's rather than the store's: the
 * editor, or a store page drawn as its preview (`builderSurfaceOf`). Read
 * once, from the address the page was loaded at: the server's request and
 * the browser's first URL are the same address, so both sides agree without
 * a payload, and a later client navigation cannot change what the page is.
 *
 * Neither surface is a shopper's visit: `app.ts` sets up no analytics,
 * pixels or consent banner on it, it is never indexed, and the plugins that
 * report on a visit (`attribution`, `web-vitals`) skip it. `pre`, so every
 * other plugin can read it; it reads nothing but the address.
 *
 * `privatePreview` is the private page a canvas draws on sample data
 * (`PRIVATE_PAGES`), or `null`.
 */
declare module '@core/app-context' {
  interface AppProvided {
    readonly $builderSurface: BuilderSurface | null;
    readonly $privatePreview: PrivatePageKey | null;
  }
}

export default definePlugin({
  name: 'builder-surface',
  enforce: 'pre',
  setup(nuxtApp): { provide: { builderSurface: BuilderSurface | null; privatePreview: PrivatePageKey | null } } {
    const address: string = isServer ? nuxtApp.ssrContext!.event.path : `${window.location.pathname}${window.location.search}`;
    return {
      provide: { builderSurface: builderSurfaceOf(address), privatePreview: privatePreviewOf(address) ?? null },
    };
  },
});
