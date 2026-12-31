import { definePlugin } from '@core/app-context';

/**
 * The last plugin of the chain: when it runs, no plugin threw before it, so
 * the app can start (`createStartupGuard`). Its order is past
 * every other plugin's.
 */
export default definePlugin({
  name: 'startup-complete',
  order: 40,
  setup(nuxtApp) {
    nuxtApp.$startupGuard?.markPluginsRan();
  },
});
