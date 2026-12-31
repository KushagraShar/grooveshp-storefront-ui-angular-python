import { signal } from '@angular/core';
import { withQuery } from 'ufo';
import { clearState, definePlugin, onAppReady, reloadApp, useState } from '@core/app-context';
import { clearNuxtData } from '@core/async-data';
import { useLocalePath } from '@core/i18n';
import type { I18n } from '@core/i18n';
import { log } from '@core/log';
import { isClient } from '@core/platform';
import { watch } from '@core/reactivity';
import type { RouteMapI18n } from '@core/routing/route-location';
import { useRouter } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { useToast } from '@ui/toast/use-toast';
import { STORE_FORMS_STATE } from '@shared/constants/builder';
import { AuthChangeEvent, RedirectToURLs } from '@shared/constants/index';
import { MARKETING_OPT_OUT_STATE } from '@shared/constants/marketing-opt-out';
import { PUSH_STATE } from '@shared/constants/web-push';
import type { AllAuthResponse, AllAuthResponseError, AuthChangeEventType } from '@shared/types/all-auth';
import type { GA4SignUpData } from '@shared/types/ga4';
import { ADDED_EMAIL_STATE } from '@app/composables/use-added-email';
import { AUTH_ADDRESS_STATE } from '@app/composables/use-auth-address';
import { usePrivatePreview } from '@app/composables/use-builder-canvas';
import { useGA4 } from '@app/composables/use-ga4';
import { loyaltySummaryKey } from '@app/composables/use-loyalty';
import { useMetaPixel } from '@app/composables/use-meta-pixel';
import { SHOPPER_TURN_STATE } from '@app/composables/use-same-shopper';
import { useShopChatReset } from '@app/composables/use-shop-chat';
import { useTrackingAllowed } from '@app/composables/use-storage-consent';
import { useTikTokPixel } from '@app/composables/use-tik-tok-pixel';
import { useAuthStore } from '@app/stores/auth';
import { useUserStore } from '@app/stores/user';
import { useUserNotificationStore } from '@app/stores/user-notification';
import {
  determineAuthChangeEvent,
  flowsOf,
  isAllAuthResponseSuccess,
  moveShopperTo,
  navigateToPendingFlow,
  reauthenticationPath,
  returnPath,
  returnTarget,
} from '@app/utils/auth';
import { authMethod } from '@app/utils/auth-method';
import { dropFormerShopperPush } from '@app/utils/web-push';

interface AuthEvent {
  signedUp: boolean;
  method: GA4SignUpData['method'];
  /**
   * The id of Django's own Meta event for this sign-up, when it sends one: the
   * pixel's goes out under it, so Meta counts the two once.
   */
  metaEventId?: string;
}

const RELOAD_TOAST_ID = 'auth:signed-out-reload';

export default definePlugin({
  name: 'auth',
  parallel: true,
  async setup(nuxtApp) {
    // Nobody signs in or out on a private page's preview (`PRIVATE_PAGES`).
    if (usePrivatePreview()) return;

    const { fetch, clear, user, loggedIn, ready, error: sessionError } = useUserSession();
    const authStore = useAuthStore();
    const userStore = useUserStore();
    const userNotificationStore = useUserNotificationStore();
    const { clearAuthState } = authStore;
    const { clearAccountState } = userStore;
    const { clearNotificationsState } = userNotificationStore;

    const authState = useState<AllAuthResponse | AllAuthResponseError>('auth-state');
    const authEvent = useState<AuthChangeEventType>('authEvent');
    // Set inside the auth:change hook from `explicit` — not by the calling component — so the flag is always visible to the watcher that reads it.
    const userInitiatedLogout = useState<boolean>('auth:userInitiatedLogout', () => false);

    const previousAuthState = signal<AllAuthResponse | AllAuthResponseError | null>(authState());

    // The account menus' standing (tier, points, business account), the unseen
    // notifications' count, the loyalty balance and history and the referral
    // code. Their keys hold no user id, so they are dropped whenever the
    // shopper they were read for is gone; the balance's, one per language, are
    // added there.
    const ACCOUNT_DATA_KEYS = [
      'account-quick-menu-summary',
      'unseenNotificationsCount',
      'loyalty-transactions',
      'loyalty-referral',
    ];

    // At once, so an answer in the same tick is already told (`useSameShopper`).
    const shopperTurn = useState(SHOPPER_TURN_STATE, () => 0);
    if (isClient)
      watch(
        () => user()?.id,
        () => shopperTurn.update((n) => n + 1),
        { flush: 'sync' },
      );

    // Another account took the tab with no sign-out between: a tab that missed
    // the logout broadcast (`websocket.ts`) gets its session with the
    // next allauth answer. All the tab holds in memory is the one before's, so
    // the page is loaded anew and nothing is cleared piece by piece. Never from
    // or to nobody, and the watch is not immediate, so the id a page starts with
    // does not set it off: it cannot repeat itself. Forced: a second swap within
    // `reloadApp`'s ten seconds would be ignored. `usePageHold` is not
    // asked: an order or a form under way would go on under the new session.
    // The page editor has a staff session of its own, and an upload under way
    // there is lost with the page (its drafts are saved on `pagehide`).
    if (isClient) {
      watch(
        () => user()?.id,
        async (id, previous) => {
          if (id === undefined || previous === undefined) return;
          // The load forgets the tab; the browser's push subscription outlives it.
          await dropFormerShopperPush({ signedIn: true });
          reloadApp({ force: true });
        },
      );

      // A sign-in can end while no page is open (its cookie ran out, or it was
      // ended from another device): the next page is a guest's from the start,
      // and no `auth:change` says so. A session that could not be read says
      // nothing.
      const nobodySignedIn = () => ready() && !sessionError() && !loggedIn();
      watch(
        nobodySignedIn,
        (nobody) => {
          if (!nobody) return;
          // Asked again once idle: somebody may have signed in meanwhile.
          onAppReady(() => (nobodySignedIn() ? dropFormerShopperPush({ signedIn: false }) : undefined));
        },
        { immediate: true },
      );
    }

    const reportedSignups = new WeakSet<object>();
    // An answer that arrives on a page whose address holds a secret (a
    // provider's callback) is reported once the visitor has left it: no
    // tracker runs there (`useTrackingAllowed`), and every hit carries the
    // address.
    const trackingAllowed = useTrackingAllowed();
    let heldAuthEvent: AuthEvent | null = null;
    async function reportAuthEvent(event: AuthEvent) {
      // The tenant store gets its tracker ids after plugin setup.
      await nuxtApp.runWithContext(() => {
        try {
          const ga4 = useGA4();
          if (event.signedUp) ga4.trackSignUp({ method: event.method });
          else ga4.trackLogin({ method: event.method });
        } catch {
          log.warn('auth', 'Could not report authentication to GA4');
        }
        if (!event.signedUp) return;
        try {
          useMetaPixel().trackCompleteRegistration({ status: 'completed' }, { eventID: event.metaEventId });
        } catch (pixelErr) {
          log.warn('auth:metaCompleteRegistration', String((pixelErr as Error)?.message ?? pixelErr));
        }
        try {
          useTikTokPixel().trackCompleteRegistration();
        } catch (pixelErr) {
          log.warn('auth:tiktokCompleteRegistration', String((pixelErr as Error)?.message ?? pixelErr));
        }
      });
    }
    if (isClient) {
      useRouter().afterEach(async () => {
        if (!heldAuthEvent || !trackingAllowed()) return;
        const event = heldAuthEvent;
        heldAuthEvent = null;
        await reportAuthEvent(event);
      });
    }
    nuxtApp.hook('auth:change', async ({ detail: newAuthState, explicit }) => {
      authState.set(newAuthState);
      // Read before `fetch()` moves it.
      const signedInBefore = loggedIn();

      // Read the session into `loggedIn` from the server BEFORE dispatching the
      // navigation handler. Otherwise the route guard (`middleware/auth.ts`)
      // reads a stale `loggedIn` and bounces a freshly-logged-in user to
      // /account/login?next=/account.
      if (isAllAuthResponseSuccess(newAuthState) && newAuthState.meta?.is_authenticated) {
        await fetch();
        withdrawReload();
      }

      const newEvent = determineAuthChangeEvent(newAuthState, previousAuthState(), signedInBefore);
      previousAuthState.set(newAuthState);

      // Django says `signed_up` once, on the first signed-in answer of the
      // session that made the account (an e-mail sign-up's verification, a
      // provider sign-in). A sign-up's own answer comes before there is an
      // account. Mark the answer even without consent so replaying it cannot
      // backfill a hit.
      const signedUp =
        newAuthState.status === 200 && 'signed_up' in newAuthState.meta && newAuthState.meta.signed_up === true;
      if (isClient && (signedUp ? !reportedSignups.has(newAuthState) : newEvent === AuthChangeEvent.LOGGED_IN)) {
        if (signedUp) reportedSignups.add(newAuthState);
        const methods =
          'data' in newAuthState && 'methods' in newAuthState.data ? newAuthState.data.methods : undefined;
        const metaEventId = signedUp ? newAuthState.meta.signed_up_event_id : undefined;
        const event = { signedUp, method: authMethod(methods), metaEventId };
        if (trackingAllowed()) await reportAuthEvent(event);
        else heldAuthEvent = event;
      }

      if (newEvent === null) {
        // Equivalent steady state — nothing actionable. Don't write to
        // authEvent (avoids "Unhandled auth event" log spam on every
        // page load when SSR carried LOGGED_IN over and the client's
        // setupSession reconciles identical state).
        return;
      }

      authEvent.set(newEvent);

      if (explicit && newEvent === AuthChangeEvent.LOGGED_OUT) {
        userInitiatedLogout.set(true);
      }

      log.info({ tag: 'auth', message: 'State changed', event: newEvent, explicit: !!explicit });

      // Dispatch directly inside the hook body — NOT via watch(authEvent).
      // A watch on it collapses consecutive equal values, so two same-event
      // dispatches in quick succession (e.g. WebAuthn signup: GET options
      // → PUT credential → POST signup, where intermediate steps may emit
      // identical FLOW_UPDATED events) would silently drop the second
      // navigation. Dispatching in the hook body fires every time.
      switch (newEvent) {
        case AuthChangeEvent.LOGGED_OUT:
          log.info('auth', 'Logged out');
          await handleLoggedOut();
          break;
        case AuthChangeEvent.LOGGED_IN:
          log.info('auth', 'Logged in');
          await handleLoggedIn();
          break;
        case AuthChangeEvent.REAUTHENTICATED:
          log.info('auth', 'Reauthenticated');
          await handleReauthenticated();
          break;
        case AuthChangeEvent.REAUTHENTICATION_REQUIRED:
          log.info('auth', 'Reauthentication required');
          await handleReauthenticationRequired();
          break;
        case AuthChangeEvent.FLOW_UPDATED:
          log.info('auth', 'Flow updated');
          await navigateToPendingFlow(authState());
          break;
      }
    });

    nuxtApp.provide('authState', authState);

    async function handleLoggedOut() {
      const wasExplicit = userInitiatedLogout();
      userInitiatedLogout.set(false);
      try {
        // No `loggedIn.value` guard — when this fires from a server-driven
        // 410, ending the session (`backend/app/api/session.py`) has already
        // cleared
        // the server cookie, but the client `loggedIn` ref may not have
        // synced yet. `clear()` is idempotent, so calling it unconditionally
        // is safe and ensures the client state catches up.
        log.info('auth', 'Clearing user session');
        // A guest's own 401 ends here too, and nobody signed out: their
        // conversation with the assistant stays.
        const signedOut = loggedIn();
        // Every end of a sign-in passes here. Django was told before the ones
        // this tab asked for (`forgetPushDevice`); for the rest there is no
        // session left to tell it with. Before the session is ended, and not
        // waited for: neither request may hold the other up.
        void nuxtApp.runWithContext(() => dropFormerShopperPush({ signedIn: false }));
        let ended = true;
        try {
          await clear();
        } catch (error) {
          ended = false;
          log.error({ action: 'auth:loggedOut', error });
        }
        // Only once the session has gone: what a read answers while it is
        // going is cleared with the rest, and what answers later is dropped
        // by the read itself (`useSameShopper`).
        await nuxtApp.runWithContext(() => forgetShopper(signedOut));
        // A guest signed nowhere out, and nothing of theirs is out of date.
        if (!ended) return signedOut ? offerReload() : undefined;
        withdrawReload();
        if (!wasExplicit && isClient) {
          // Session was killed by the server (410/401) — surface it so the
          // user isn't silently redirected mid-task. The toast needs the app's
          // context, and this runs outside the plugin's, so wrap in
          // runWithContext.
          try {
            nuxtApp.runWithContext(() => {
              const toast = useToast();
              const { t } = nuxtApp.$i18n as I18n;
              toast.add({
                title: t('auth.session_expired_title'),
                description: t('auth.session_expired_description'),
                color: 'warning',
                icon: 'i-heroicons-lock-closed',
              });
            });
          } catch (toastError) {
            log.warn({ tag: 'auth', message: 'Failed to surface session-expired toast', error: toastError });
          }
        }
        return await navigateToUrl({ path: RedirectToURLs.LOGOUT_REDIRECT_URL });
      } catch (error) {
        log.error({ action: 'auth:loggedOut', error });
      }
    }

    /**
     * The sign-in is over, but this tab could not be told: it still counts the
     * shopper as signed in. A reload asks who the cookie names.
     */
    function offerReload() {
      if (!isClient) return;
      nuxtApp.runWithContext(() => {
        const { t } = nuxtApp.$i18n as I18n;
        useToast().add({
          id: RELOAD_TOAST_ID,
          title: t('auth.signed_out_reload_title'),
          description: t('auth.signed_out_reload_description'),
          color: 'warning',
          duration: 0,
          actions: [
            {
              label: t('error.part_lost.reload'),
              color: 'neutral',
              variant: 'outline',
              onClick: () => reloadApp({ force: true }),
            },
          ],
        });
      });
    }

    /** Takes the offer back: the tab knows again who is signed in. */
    function withdrawReload() {
      if (isClient) nuxtApp.runWithContext(() => useToast().remove(RELOAD_TOAST_ID));
    }

    /** Drops what the tab keeps of the signed-in shopper; the cart is `setup.ts`'s. */
    function forgetShopper(signedOut: boolean) {
      if (signedOut) useShopChatReset()();
      clearAuthState();
      clearAccountState();
      clearNotificationsState();
      // The next shopper must not read the signed-out one's.
      const { locales } = nuxtApp.$i18n as I18n;
      clearNuxtData([...ACCOUNT_DATA_KEYS, ...locales().map(({ code }) => loyaltySummaryKey(code))]);
      clearState(MARKETING_OPT_OUT_STATE);
      // Again: a read answered while the session was ending wrote them back.
      clearState(Object.values(PUSH_STATE));
      clearState([ADDED_EMAIL_STATE, STORE_FORMS_STATE]);
    }

    async function handleLoggedIn() {
      try {
        // Kept only for starting a sign-in again, which is now done.
        clearState(AUTH_ADDRESS_STATE);
        const router = useRouter();
        await dropFormerShopperPush({ signedIn: true });
        // `returnPath` drops a destination off the store and one that is
        // an auth page itself (no return to the sign-in form).
        const returnToPath = returnPath(router.currentRoute().query.next) as keyof RouteMapI18n | undefined;
        return await navigateToUrl({ path: returnToPath ?? RedirectToURLs.LOGIN_REDIRECT_URL });
      } catch (error) {
        log.error({ action: 'auth:loggedIn', error });
      }
    }

    async function handleReauthenticated() {
      try {
        const router = useRouter();
        const safeNext = returnPath(router.currentRoute().query.next) as keyof RouteMapI18n | undefined;
        return await navigateToUrl({ path: safeNext || RedirectToURLs.LOGIN_REDIRECT_URL });
      } catch (error) {
        log.error({ action: 'auth:reauthenticated', error });
      }
    }

    async function handleReauthenticationRequired() {
      try {
        const next = returnTarget(useRouter().currentRoute());
        const flowPath = reauthenticationPath(flowsOf(authState()));
        if (flowPath) {
          log.info('auth', 'Navigating to reauthentication flow');
          return await navigateToUrl({ path: flowPath, query: next ? { next } : undefined });
        } else {
          log.warn('auth', 'No reauthentication flow found');
        }
      } catch (error) {
        log.error({ action: 'auth:reauthenticationRequired', error });
      }
    }

    async function navigateToUrl({ path, query }: { path: keyof RouteMapI18n; query?: Record<string, string> }) {
      try {
        const localePath = useLocalePath();
        // A string, not `{ path }`: the router keeps only the pathname of a
        // location object's path, which dropped `next`'s query and hash.
        const url = withQuery(localePath(path), query ?? {});
        log.info({ tag: 'auth', message: 'Navigating to URL', url });
        return nuxtApp.runWithContext(() => moveShopperTo(url));
      } catch (error) {
        log.error({ action: 'auth:navigate', error });
      }
    }
  },
});
