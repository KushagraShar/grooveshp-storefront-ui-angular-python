import { computed, signal } from '@angular/core';
import { definePlugin, useState } from '@core/app-context';
import { useCookie } from '@core/cookie';
import { cookieList, isDecisionEffective } from '@shared/cookie-control/methods';
import { COOKIE_CONTROL_OPTIONS } from '@shared/cookie-control/options';
import type { Cookie, State } from '@shared/cookie-control/types';
import type { TenantConfig } from '@shared/openapi/types.gen';
import { optionalServiceNames } from '@shared/utils/optional-services';

declare module '@core/app-context' {
  interface AppProvided {
    $cookies: State;
  }
}

const sameIds = (a: readonly string[] | undefined, b: readonly string[] | undefined) =>
  a === undefined || b === undefined ? a === b : a.length === b.length && a.every((id, index) => id === b[index]);

/**
 * The visitor's consent decision as state, which every gate reads (`useStorageConsent`, the pixel and tag setups, `attribution`).
 *
 * The consent cookies are the one source of truth, in every tab and on the server. `isConsentGiven`, `cookiesEnabledIds` and
 * `cookiesEnabled` are derived from their signals: the marker `ncc_c`, the enabled ids `ncc_e` and the services `ncc_s`. A
 * decision taken or withdrawn in another tab reaches this one through those signals, which `CookieJar` keeps in step, also in a
 * tab restored from the back/forward cache, and every gate follows.
 *
 * Only the tab that asks writes them: `useCookieConsent().save()`, through the signals held here (`consentCookies`). A change
 * another tab made, a deletion included, is never written back.
 *
 * A decision counts only when the marker is current and the services recorded beside it cover every optional service the store
 * lists now (`isDecisionEffective`, the rule FastAPI reads a signup's consent with). Otherwise no category is enabled. It is
 * applied at load and at every change, whichever tab made it, on the server render too: a tab whose store lists one service more
 * than the tab that answered never adopts that answer, and never attests a service the visitor was not shown. The cookies
 * themselves stay until the visitor answers, so reloading before that asks again.
 *
 * Each cookie moves only what it names, and `save()` writes the marker last, so a tab saving a decision never lets another see
 * it half written.
 */
export default definePlugin({
  name: 'cookie-control',
  dependsOn: ['tenant'],
  setup() {
    const options = COOKIE_CONTROL_OPTIONS;
    const cookie = (name: string) => useCookie<string | null | undefined>(name, {
      ...options.cookieOptions, expires: () => new Date(Date.now() + options.cookieExpiryOffsetMs),
    });
    const consentCookies = {
      consent: cookie(options.cookieNameIsConsentGiven),
      enabledIds: cookie(options.cookieNameCookiesEnabledIds),
      services: cookie(options.cookieNameConsentServices),
    };
    const tenant = useState<TenantConfig | null>('tenant');

    const optionalServices = computed(() => optionalServiceNames(tenant()));
    const isConsentGiven = computed(() =>
      isDecisionEffective(consentCookies.consent(), consentCookies.services(), optionalServices(), options));
    // The same list while the cookie's content is unchanged, so a change to another cookie wakes no gate.
    const cookiesEnabledIds = computed(() => (isConsentGiven() ? cookieList(consentCookies.enabledIds()) : undefined), { equal: sameIds });
    const cookiesEnabled = computed<Cookie[] | undefined>(() => {
      const ids = cookiesEnabledIds();
      return ids && [...options.cookies.necessary, ...options.cookies.optional].filter(({ id }) => ids.includes(id));
    });
    const state: State = {
      consentCookies, isConsentGiven, cookiesEnabled, cookiesEnabledIds, isModalActive: signal(false), moduleOptions: options,
    };
    return { provide: { cookies: state } };
  },
});
