import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { DOCUMENT, Location } from '@angular/common';
import { NavigationCancel, NavigationCancellationCode, NavigationEnd, NavigationError, NavigationSkipped, Router } from '@angular/router';
import type { SupportedLocale } from '@app/i18n/locales';
import { injectApp, isInInjectionContext } from '../injector';
import { pageNamed, pathOf, resolveAddress, splitLocale, withLocale } from './address';
import { isExternalUrl, stringifyQuery } from './route-location';
import type { RouteLocation, RouteLocationRaw } from './route-location';

export { resolveAddress, splitLocale } from './address';

/** Why a navigation ended without its page. */
export interface NavigationFailure {
  /** Kept back by a guard, overtaken by the next one, or to the page the visitor is on. */
  type: 'aborted' | 'cancelled' | 'duplicated';
}
const FAILURES: ReadonlySet<unknown> = new Set<NavigationFailure['type']>(['aborted', 'cancelled', 'duplicated']);
/** Whether a navigation ended without its page, for the reason `type` if given. */
export const isNavigationFailure = (failure: unknown, type?: NavigationFailure['type']): failure is NavigationFailure =>
  typeof failure === 'object' && failure !== null && 'type' in failure && FAILURES.has(failure.type) && (!type || failure.type === type);

/** What a guard says: nothing to let the visitor pass, `false` to keep them, an address to send them there. */
export type GuardAnswer = void | undefined | boolean | GuardRedirect;
export interface GuardRedirect {
  redirect: string;
  replace?: boolean;
}
export type Guard = (to: RouteLocation, from: RouteLocation) => GuardAnswer | Promise<GuardAnswer>;
type AfterListener = (to: RouteLocation, from: RouteLocation, failure?: NavigationFailure) => unknown;
type ErrorListener = (error: unknown, to: RouteLocation) => unknown;

function listeners<T>(): { all: Set<T>; add: (listener: T) => () => void } {
  const all = new Set<T>();
  return { all, add: (listener) => { all.add(listener); return () => all.delete(listener); } };
}

/** Navigation in the application's own terms: route names, language-aware paths and the current address as signals. */
@Injectable({ providedIn: 'root' })
export class AppRouter {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly document = inject(DOCUMENT);

  private readonly current = signal<RouteLocation>(resolveAddress(this.location.path(true) || '/'));
  private readonly onScreen = signal<RouteLocation>(this.current());
  /** The address in the browser: it changes as soon as a navigation is let through. */
  readonly currentRoute = this.current.asReadonly();
  /** The address of the page on screen: it follows once the new page is there. */
  readonly shownRoute = this.onScreen.asReadonly();
  readonly locale = computed(() => splitLocale(this.current().path).locale);

  private readonly before = listeners<Guard>();
  private readonly resolving = listeners<Guard>();
  private readonly after = listeners<AfterListener>();
  private readonly errors = listeners<ErrorListener>();
  readonly beforeEach = this.before.add;
  /** Asked last, after every guard of the page. */
  readonly beforeResolve = this.resolving.add;
  readonly afterEach = this.after.add;
  readonly onError = this.errors.add;
  readonly guards = { before: this.before.all, resolving: this.resolving.all };

  /** The navigation under way: the same object its guards were given, with what they changed. */
  private heading: { to: RouteLocation; from: RouteLocation } | undefined;
  /** Where the visitor was going when a guard sent them elsewhere. */
  private redirectedFrom: RouteLocation | undefined;
  /** Whether guards are running: `navigateTo` then answers for the guard instead of starting a navigation. */
  guarding = 0;

  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        const from = this.heading?.from ?? this.current();
        const to = this.arrive(event.urlAfterRedirects);
        this.heading = undefined;
        this.redirectedFrom = undefined;
        this.after.all.forEach(listener => listener(to, from));
      }
      else if (event instanceof NavigationCancel) {
        if (event.code === NavigationCancellationCode.Redirect) return;
        this.redirectedFrom = undefined;
        const superseded = event.code === NavigationCancellationCode.SupersededByNewNavigation;
        this.failed(event.url, { type: superseded ? 'cancelled' : 'aborted' });
      }
      else if (event instanceof NavigationError) {
        const to = this.heading?.to ?? resolveAddress(event.url);
        this.heading = undefined;
        this.redirectedFrom = undefined;
        this.errors.all.forEach(listener => listener(event.error, to));
      }
      else if (event instanceof NavigationSkipped) {
        this.heading = undefined;
        this.failed(event.url, { type: 'duplicated' });
      }
    });
  }

  private failed(url: string, failure: NavigationFailure): void {
    const { to, from } = this.heading ?? { to: resolveAddress(url), from: this.current() };
    if (failure.type === 'aborted') this.heading = undefined;
    this.after.all.forEach(listener => listener(to, from, failure));
  }

  /** The address a navigation leads to, one object from its first guard to its page. */
  headTo(url: string): { to: RouteLocation; from: RouteLocation } {
    if (this.heading?.to.fullPath !== url) {
      this.heading = { to: { ...resolveAddress(url), redirectedFrom: this.redirectedFrom }, from: this.current() };
    }
    return this.heading!;
  }

  /** Where the navigation under way leads, else the current address. */
  currentHeading(): RouteLocation {
    return this.heading?.to ?? this.current();
  }

  /** Remembered when a guard sends the visitor elsewhere: the next page can ask where they were going. */
  markRedirect(from: RouteLocation): void {
    this.redirectedFrom ??= from;
  }

  /** The navigation to `url` is let through. Its address is the one the guards were given, with what they changed: the layout, say. */
  arrive(url: string): RouteLocation {
    if (this.heading?.to.fullPath === url || this.current().fullPath !== url) this.current.set(this.headTo(url).to);
    return this.current();
  }

  /** The page of the current address is on screen. */
  settle(): void {
    this.onScreen.set(this.current());
  }

  /** The address of `to`. A relative one (`{ query }` alone) keeps the page. */
  href(to: RouteLocationRaw, locale: SupportedLocale = this.locale()): string {
    if (typeof to === 'string') return to;
    const here = this.current();
    const path = to.name !== undefined
      ? pathOf(to.name, { ...(to.name === here.name ? here.params : {}), ...to.params }, locale)
      : to.path ?? here.path;
    return `${encodeURI(path).replace(/%25(?=[\da-f]{2})/gi, '%')}${stringifyQuery(to.query)}${to.hash ?? ''}`;
  }

  resolve(to: RouteLocationRaw): RouteLocation & { href: string } {
    const href = this.href(to);
    return { ...resolveAddress(href), href };
  }

  /** Whether the page on screen is the one `to` leads to, whatever its query. */
  isActive(to: RouteLocationRaw | null | undefined): boolean {
    if (to === null || to === undefined) return false;
    const href = this.href(to);
    if (isExternalUrl(href)) return false;
    const here = this.current();
    const there = resolveAddress(href);
    return there.name !== undefined && there.name === here.name
      && Object.entries(there.params).every(([key, value]) => here.params[key] === value);
  }

  hasRoute(name: string): boolean {
    return pageNamed(name) !== undefined;
  }

  /** The path of a page by name, in a language: `localePath('cart', 'en')` is `/en/cart`. */
  localePath(to: RouteLocationRaw, locale: SupportedLocale = this.locale()): string {
    if (typeof to === 'string') return this.hasRoute(to) || !to.startsWith('/') ? pathOf(to, {}, locale) : withLocale(to, locale);
    if (to.name !== undefined) return this.href(to, locale);
    return this.href({ ...to, path: withLocale(to.path ?? '/', locale) }, locale);
  }

  /** The page on screen in another language: '' for an address that is no page. */
  switchLocalePath(locale: SupportedLocale): string {
    return this.current().name === undefined ? '' : this.currentPath(locale);
  }

  /** The current address in a language, whether it is a page or not. */
  currentPath(locale: SupportedLocale): string {
    const { path, query, hash } = this.current();
    return `${encodeURI(withLocale(path, locale))}${stringifyQuery(query)}${hash}`;
  }

  async push(to: RouteLocationRaw, options: { replace?: boolean } = {}): Promise<boolean> {
    const url = this.href(to);
    if (isExternalUrl(url)) {
      this.document.location.assign(url);
      return true;
    }
    const replaceUrl = options.replace ?? (typeof to === 'object' ? to.replace : false) ?? false;
    const state = typeof to === 'object' ? to.state : undefined;
    try { return await this.router.navigateByUrl(url, { replaceUrl, state }); }
    // Told to whoever listens for navigation errors.
    catch { return false; }
  }

  replace(to: RouteLocationRaw): Promise<boolean> {
    return this.push(to, { replace: true });
  }

  back(): void {
    this.location.back();
  }
}

export const useRouter = (): AppRouter => injectApp(AppRouter);

/** The address of the page a component belongs to, given by the page outlet: it stands still while the next page is made. */
export const PAGE_ROUTE = new InjectionToken<Signal<RouteLocation>>('PAGE_ROUTE');

/** The address of the page. Its properties are live: read in a template or a computed, they follow a change of address. */
export function useRoute(): RouteLocation {
  const router = useRouter();
  const route = (isInInjectionContext() ? inject(PAGE_ROUTE, { optional: true }) : null) ?? router.shownRoute;
  return {
    get name() { return route().name; },
    get path() { return route().path; },
    get fullPath() { return route().fullPath; },
    get params() { return route().params; },
    get query() { return route().query; },
    get hash() { return route().hash; },
    get meta() { return route().meta; },
    get redirectedFrom() { return route().redirectedFrom; },
    get matched() { return route().matched; },
  };
}
