import { definePlugin } from '@core/app-context';
import { useEventListener } from '@core/browser';
import { log } from '@core/log';
import { isNavigationFailure } from '@core/routing/navigation';
import { useRoute, useRouter } from '@core/routing/router';
import {
  clientErrorPage,
  createClientErrorReporter,
  navigationTargetOf,
} from '@app/utils/client-errors';

/**
 * Browser errors into the logs (`log.source:client` in VictoriaLogs).
 *
 * The client log (`core/log.ts`) ships only explicit `log.*` calls, so uncaught
 * component errors, startup errors, window errors and unhandled promise
 * rejections are sent from here. Each distinct error goes through `log.error`
 * once per
 * page load (`createClientErrorReporter`); the ingest route is
 * rate-limited on the server. The errors that follow a start broken by the
 * visitor's connection go out at `warn`. Each report
 * names its page by route pattern (`ClientErrorPage`): the page shown, as
 * `useRoute()` holds it until the new page renders, and the page the
 * latest navigation is heading for, recorded before the app's other route
 * middleware runs (`0.navigation-target.ts`) or, once the router has
 * moved on, the router's own route while the new page sets up.
 */
export default definePlugin((nuxtApp) => {
  const router = useRouter();
  const shown = useRoute();
  const navigation = navigationTargetOf(nuxtApp);
  // A navigation an earlier plugin started has landed by now.
  navigation.settle(router.currentRoute());
  router.afterEach((to, _from, failure) => {
    // A press on a link to the page they are on ends here, with no guard run.
    if (isNavigationFailure(failure, 'duplicated')) navigation.stay();
    else navigation.settle(to);
  });
  router.onError((_error, to) => {
    navigation.fail(to);
  });

  const report = createClientErrorReporter((level, entry) => log[level](entry), {
    page: () => clientErrorPage(shown, router.currentRoute(), navigation.pattern()),
    startupError: () => nuxtApp.$startupGuard?.startupError(),
  });

  nuxtApp.hook('vue:error', (error, _instance, info) => {
    report('vue-error', error, info);
  });
  // A script the visitor's browser could not download, told before the page reloads
  // (`chunk-reload.ts`). Logged at `warn`, once, however many hooks the error reaches.
  nuxtApp.hook('app:chunkError', ({ error }) => {
    report('chunk-error', error);
  });
  nuxtApp.hook('app:error', (error) => {
    report('app-error', error);
  });

  useEventListener(window, 'error', (event: ErrorEvent) => {
    // A cross-origin script (a pixel, an extension) reports only
    // "Script error." with no error object: nothing to act on.
    if (!event.error && event.message === 'Script error.') return;
    report('window-error', event.error ?? event.message);
  });
  useEventListener(window, 'unhandledrejection', (event: PromiseRejectionEvent) => {
    report('unhandled-rejection', event.reason);
  });
});
