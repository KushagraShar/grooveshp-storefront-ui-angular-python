import { definePlugin } from '@core/app-context';
import { createStartupGuard } from '@app/utils/startup-guard';

declare module '@core/app-context' {
  interface AppProvided {
    /** Only in the browser. */
    readonly $startupGuard?: ReturnType<typeof createStartupGuard>;
  }
}

/**
 * Keeps the server-rendered page when the app cannot start in the browser
 * (`createStartupGuard`).
 *
 * Ordered before the ordinary plugins (order -25): whether the server rendered
 * an error is read here, before any plugin that can set one in the browser. The
 * decision waits for `app:beforeMount`, after the first navigation
 * (`core/start.ts`), and a throw there stops the start, so nothing draws over
 * the server's page. `startup-complete.ts`, the last plugin, tells the guard
 * the chain was not cut.
 *
 * In development too a plugin that throws leaves the rendered page standing:
 * the error is in the console and in the client error reports.
 */
export default definePlugin({
  name: 'startup-guard',
  order: -25,
  setup(nuxtApp) {
    const guard = createStartupGuard(Boolean(nuxtApp.payload.serverRendered && !nuxtApp.payload.error));
    nuxtApp.hook('app:error', guard.onAppError);
    nuxtApp.hook('app:beforeMount', () => guard.onBeforeMount(Boolean(nuxtApp.payload.error)));
    return { provide: { startupGuard: guard } };
  },
});
