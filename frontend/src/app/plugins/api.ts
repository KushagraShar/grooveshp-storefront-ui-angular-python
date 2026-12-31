import { definePlugin } from '@core/app-context';
import { $fetch } from '@core/http';
import type { $Fetch } from '@core/http';
import { isServer } from '@core/platform';
import { usePrivatePreview } from '@app/composables/use-builder-canvas';
import { apiRequestHooks } from '@app/utils/api';

declare module '@core/app-context' {
  interface AppProvided {
    readonly $api: $Fetch;
    readonly $privatePreviewFetch: $Fetch | undefined;
  }
}

type Fetchers = {
  api: $Fetch;
  /** On a private page's preview, while the server draws it. */
  privatePreviewFetch: $Fetch | undefined;
};

/**
 * Provides `$api`: the `$fetch` instance for the storefront's own `/api`,
 * which states the page's locale on every request and keeps the
 * browser's HTTP cache out of it (`apiRequestHooks` in app/utils/api.ts).
 *
 * `enforce: 'pre'` so it is provided before any plugin whose stores call `$api`
 * during bootstrap.
 *
 * On a private page's preview (`usePrivatePreview`) the app's fetchers answer
 * from a table of samples, before anything has asked: on the server through
 * `$privatePreviewFetch`, which the others take too
 * (`app/composables/use-api.ts`),
 * in the browser through `window.fetch`, which they all end in.
 */
export default definePlugin({
  name: 'api',
  enforce: 'pre',
  dependsOn: ['builder-surface'],
  // Named, since the app's own type is made of what this answers.
  async setup(nuxtApp): Promise<{ provide: Fetchers }> {
    const fetchers = (base: $Fetch, privatePreviewFetch?: $Fetch): { provide: Fetchers } => ({
      provide: { api: base.create({ onRequest: apiRequestHooks(nuxtApp) }) as $Fetch, privatePreviewFetch },
    });

    const previewed = usePrivatePreview();
    if (!previewed) return fetchers($fetch as $Fetch);
    if (isServer) {
      const { drawPrivatePreview } = await import('@app/private-preview/server');
      const answers = await nuxtApp.runWithContext(() => drawPrivatePreview(previewed));
      return fetchers(answers, answers);
    }
    const { openPrivatePreview } = await import('@app/private-preview/browser');
    nuxtApp.runWithContext(() => openPrivatePreview(nuxtApp, previewed));
    return fetchers($fetch as $Fetch);
  },
});
