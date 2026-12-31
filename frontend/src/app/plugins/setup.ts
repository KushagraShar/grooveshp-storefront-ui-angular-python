import { definePlugin, onAppReady } from '@core/app-context';
import { log } from '@core/log';
import { isClient, isServer } from '@core/platform';
import { watch } from '@core/reactivity';
import { useRequestEvent } from '@core/request';
import { useUserSession } from '@core/session';
import { usePrivatePreview } from '@app/composables/use-builder-canvas';
import { useUserLanguage } from '@app/composables/use-user-language';
import { useAuthStore } from '@app/stores/auth';
import { useCartStore } from '@app/stores/cart';
import { useUserStore } from '@app/stores/user';
import { useUserNotificationStore } from '@app/stores/user-notification';

export default definePlugin({
  name: 'setup',
  parallel: true,
  dependsOn: ['auth'],
  async setup(nuxtApp) {
    // A private page the editor previews has no visitor: the server seats the
    // sample one (`PRIVATE_PAGES`), who travels in the payload, and the
    // browser restores nobody.
    const previewed = usePrivatePreview();
    if (previewed) {
      if (isServer) {
        const { seatSampleVisitor } = await import('@app/private-preview/server');
        await nuxtApp.runWithContext(() => seatSampleVisitor(previewed));
      }
      return;
    }

    // Cached SSR renders (the page cache, `backend/app/gateway/`) MUST stay
    // anonymous: the payload of this render is replayed to every visitor for
    // the cache lifetime, so fetching the triggering visitor's
    // session/account/CART here would bake their data into shared HTML.
    // `event.context.cache` says the page is one of those. setupCart is the
    // concrete leak: it forwards the request cookies and has no loggedIn guard,
    // so even a guest's cart would be cached.
    if (isServer && useRequestEvent()?.context?.cache) {
      return;
    }

    const { loggedIn } = useUserSession();
    const userStore = useUserStore();
    const { setupAccount } = userStore;
    const cartStore = useCartStore();
    const { setupCart, refreshCart, cleanCartState } = cartStore;
    const authStore = useAuthStore();
    const { setupConfig, setupSession, setupSessions, setupAuthenticators } = authStore;
    const userNotificationStore = useUserNotificationStore();
    const { setupNotifications } = userNotificationStore;
    const { syncFromUser: syncLanguageFromUser } = useUserLanguage();

    // Pages served from the page cache (payload.isCached, see the server guard
    // above) hydrate over ANONYMOUS markup, so nothing user-specific may load
    // before hydration or what the browser draws diverges from the server's
    // DOM. The session is asked on app:suspense:resolve (`start` in
    // `core/session.ts`; its hook registers first and hooks run serially, so
    // `loggedIn` is accurate here); the loggedIn watcher below then restores
    // account/cart/sessions for logged-in users. Only two things fall through
    // the cracks and are done explicitly: the allauth config (needed by auth UI
    // regardless) and GUEST carts (cookie-bound, no loggedIn flip to trigger
    // the watcher).
    const registerLoggedInWatcher = () => {
      watch(
        loggedIn,
        async (value, oldValue) => {
          if (value === oldValue) return;
          if (value) {
            await setupSession();

            await Promise.allSettled([setupAccount(), setupSessions(), setupAuthenticators(), setupNotifications()]);
            await setupCart();
            await syncLanguageFromUser();
          } else {
            await cleanCartState();
          }
        },
        { immediate: false },
      );
    };

    const hydratesAnonymousMarkup = nuxtApp.payload.serverRendered && nuxtApp.payload.isCached;
    if (isClient && hydratesAnonymousMarkup) {
      nuxtApp.hook('app:suspense:resolve', async () => {
        try {
          await setupConfig();
          if (!loggedIn()) {
            await setupCart();
          }
        } catch (error) {
          log.error({ action: 'setup:cached-page-restore:failed', error });
        }
      });

      registerLoggedInWatcher();
      return;
    }

    try {
      // Critical for SSR: config and session in parallel (both needed for initial render)
      await Promise.all([setupConfig(), setupSession()]);

      // The cart the server read comes with the page, which hydrates over what
      // was drawn of it.
      const cartCame = cartStore.loaded();

      // Cart and account needed for header UI during SSR
      await Promise.all([setupAccount(), ...(cartCame ? [] : [setupCart()])]);

      // The sessions, authenticators and notifications the server did not
      // load come once the page has hydrated (`onAppReady`, nothing on the
      // server): in the store any earlier, a page that draws them hydrates
      // over markup made without them. So does the cart as it is by now,
      // where the server read one: another answer than the page was drawn
      // from would leave its buttons as the server drew them.
      //
      // ``Promise.allSettled`` (not ``Promise.all``) so one failing
      // call — e.g. an expired session token causing ``setupSessions``
      // to 401 — doesn't cancel the other two.
      onAppReady(
        async () => {
          const results = await Promise.allSettled([
            setupSessions(),
            setupAuthenticators(),
            setupNotifications(),
            // It says itself when it fails, and never rejects.
            ...(cartCame ? [refreshCart()] : []),
          ]);
          results.forEach((r, i) => {
            if (r.status === 'rejected') {
              const name = ['setupSessions', 'setupAuthenticators', 'setupNotifications'][i];
              log.warn({ tag: 'setup', message: `deferred ${name} failed`, error: r.reason });
            }
          });
          // A page that is never idle still gets them.
        },
        { timeout: 2000 },
      );
    } catch (error) {
      log.error({ action: 'setup:failed', error });
    }

    registerLoggedInWatcher();
  },
});
