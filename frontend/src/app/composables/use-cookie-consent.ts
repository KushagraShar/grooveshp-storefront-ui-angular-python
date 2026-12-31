import { useCookie } from '@core/cookie';
import { isClient } from '@core/platform';
import { watch } from '@core/reactivity';
import { getAllCookieIdsString, getCookieIds } from '@shared/cookie-control/methods';
import { COOKIE_ID_SEPARATOR } from '@shared/cookie-control/types';
import { optionalServiceNames } from '@shared/utils/optional-services';
import { postCookieConsentEvent } from '@app/utils/cookie-consent-events';
import { useCookieControl } from './use-cookie-control';
import { useTenant } from './use-tenant';

/**
 * The visitor's cookie decision, for the banner and preferences every
 * design shows (`components/chrome/cookie-consent.ts`,
 * `components/cookie/preferences.ts`).
 *
 * The state is the cookie-control plugin's (`useCookieControl`), derived from
 * the consent cookies, and the categories are in
 * `shared/cookie-control/options.ts`. `save` is the one writer of those
 * cookies: the state, here
 * and in the store's other open tabs, follows from them. When a save resolves
 * the banner (no decision counted before it), it also posts the
 * `consent_decision` event once from this tab.
 */
export function useCookieConsent() {
  const { consentCookies, isConsentGiven, moduleOptions } = useCookieControl();
  const tenant = useTenant();

  /**
   * Decide: the necessary categories, plus the optional ones named. The
   * cookies are written in this order, each with the decision's expiry
   * (`cookieExpiryOffsetMs`, which the plugin's refs carry): the enabled ids,
   * the services this page's store lists now (the answering tab attests what
   * its banner named), and the marker last, so that no tab sees a decision
   * before everything it needs is there.
   */
  function save(optionalIds: readonly string[]) {
    const wasDecided = isConsentGiven();
    const optionalEnabled = moduleOptions.cookies.optional.filter((cookie) => optionalIds.includes(cookie.id));
    const enabled = [...moduleOptions.cookies.necessary, ...optionalEnabled];
    const enabledIds = getCookieIds(enabled);
    consentCookies.enabledIds.set(enabledIds.join(COOKIE_ID_SEPARATOR));
    consentCookies.services.set(optionalServiceNames(tenant()).join(COOKIE_ID_SEPARATOR));
    consentCookies.consent.set(getAllCookieIdsString(moduleOptions));

    if (!wasDecided) {
      const decision =
        optionalEnabled.length === 0
          ? 'decline_all'
          : optionalEnabled.length === moduleOptions.cookies.optional.length
            ? 'accept_all'
            : 'accept_partial';
      void postCookieConsentEvent({
        event: 'consent_decision',
        decision,
        enabledIds,
      });
    }
  }

  return {
    acceptAll: () => save(getCookieIds(moduleOptions.cookies.optional)),
    necessaryOnly: () => save([]),
    save,
  };
}

const removeCookie = (name: string) => useCookie(name).set(undefined);

/**
 * Keeps the page in step with the decision: the scripts and cookies each
 * category governs. It injects the `src` scripts of the enabled categories and
 * removes the scripts and `targetCookieIds` of the optional ones that are not
 * enabled. It writes none of the consent cookies (`useCookieConsent().save()`
 * is the one writer): the decision is derived from them
 * (`plugins/cookie-control.ts`). Run it once, from the component that hosts the
 * banner.
 */
export function useCookieConsentSync() {
  const { cookiesEnabled, moduleOptions } = useCookieControl();

  watch(
    cookiesEnabled,
    (current) => {
      if (!isClient) return;
      const enabled = current ?? [];

      for (const src of enabled.flatMap((cookie) => cookie.src ?? [])) {
        if (document.head.querySelector(`script[src="${src}"]`)) continue;
        const script = document.createElement('script');
        script.src = src;
        document.head.appendChild(script);
      }

      for (const cookie of moduleOptions.cookies.optional.filter((optional) => !enabled.includes(optional))) {
        for (const id of cookie.targetCookieIds ?? []) removeCookie(id);
        for (const src of [cookie.src ?? []].flat()) {
          document.head.querySelectorAll(`script[src="${src}"]`).forEach((script) => script.remove());
        }
      }
    },
    { deep: true, immediate: true },
  );
}
