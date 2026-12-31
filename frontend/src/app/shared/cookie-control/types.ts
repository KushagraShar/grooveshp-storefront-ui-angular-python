import type { Signal, WritableSignal } from '@angular/core';
import type { CookieOptions } from '@core/cookie';

export const COOKIE_ID_SEPARATOR = '~';

export interface Cookie {
  description?: string;
  id: string;
  name: string;
  src?: string | string[];
  targetCookieIds?: string[];
}

export interface ModuleOptions {
  cookieExpiryOffsetMs: number;
  cookieNameCookiesEnabledIds: string;
  cookieNameConsentServices: string;
  cookieNameIsConsentGiven: string;
  cookies: {
    necessary: Cookie[];
    optional: Cookie[];
  };
  cookieOptions: Omit<CookieOptions<string | null | undefined>, 'default'>;
}

/**
 * The three cookies that make a decision, as the shared signals `useCookie` keeps in step across tabs. The plugin derives the
 * state from them; the one writer, `useCookieConsent().save()`, sets them. Nothing else does: an imported change must reach
 * the signals and nothing more.
 */
export interface ConsentCookies {
  /** `cookieNameIsConsentGiven`: the marker, written last. */
  consent: WritableSignal<string | null | undefined>;
  /** `cookieNameCookiesEnabledIds`: the enabled categories, `~`-separated. */
  enabledIds: WritableSignal<string | null | undefined>;
  /** `cookieNameConsentServices`: the services the banner named, `~`-separated. */
  services: WritableSignal<string | null | undefined>;
}

/**
 * What the cookies say, as the gates read it. All three are derived, so they are read-only: `isConsentGiven` is true only for a
 * decision that is current and covers every service the store lists now, and `cookiesEnabledIds` and `cookiesEnabled` are
 * `undefined` otherwise.
 */
export interface State {
  consentCookies: ConsentCookies;
  cookiesEnabled: Signal<Cookie[] | undefined>;
  cookiesEnabledIds: Signal<string[] | undefined>;
  isConsentGiven: Signal<boolean>;
  isModalActive: WritableSignal<boolean>;
  moduleOptions: ModuleOptions;
}
