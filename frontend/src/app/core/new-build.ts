import { onAppReady } from './app-context';
import type { App } from './app-context';
import { injectApp } from './injector';
import { STOREFRONT_CONTEXT } from './storefront-context';

const HOUR = 60 * 60 * 1000;

/** Asks once an hour which build the server serves, and tells of a newer one than this page's, once (`app:manifest:update`). */
export function watchForNewBuild(app: App): void {
  const { buildId } = injectApp(STOREFRONT_CONTEXT);
  const ask = async (): Promise<void> => {
    try {
      const response = await fetch('/api/_build', { priority: 'low', cache: 'no-store' });
      const { id } = await response.json() as { id?: string };
      if (id && id !== buildId) return void app.callHook('app:manifest:update');
    }
    catch { /* asked again in an hour */ }
    setTimeout(ask, HOUR);
  };
  onAppReady(() => void setTimeout(ask, HOUR));
}
