import { Injectable, inject } from '@angular/core';
import { RedirectCommand, Router } from '@angular/router';
import type { ActivatedRouteSnapshot, CanActivateFn, Route, RouteReuseStrategy, Routes, UrlMatcher, UrlSegment } from '@angular/router';
import { GLOBAL_GUARDS, NAMED_GUARDS } from '@app/middleware/guard-table';
import { PAGES } from '@app/pages/page-table';
import { splitLocale } from './address';
import { useApp } from '../app-context';
import { AppFailure, createError } from '../error';
import { fetchScript } from '../script-file';
import { useI18n } from '../i18n';
import { isServer } from '../platform';
import { useRequestEvent } from '../request';
import { Layouts } from './layout-outlet';
import type { PageRecord } from './route-location';
import { AppRouter, resolveAddress } from './router';
import type { Guard } from './router';

/** Runs the guards of a page: the application's own, the page's, then those a plugin added. */
const passGuards: CanActivateFn = async (_route, state) => {
  const app = useApp();
  const angular = inject(Router);
  const pages = inject(AppRouter);
  const layouts = inject(Layouts);
  const failure = inject(AppFailure);
  const i18n = useI18n();
  const { to, from } = pages.headTo(state.url);
  const page = PAGES.find(one => one.path === to.matched[0]?.path);
  const notFound = (statusText: string) => createError({ status: 404, statusText, data: { path: to.fullPath } });

  pages.guarding++;
  try {
    await app.callHook('page:loading:start');
    if (page?.validate?.(to) === false) throw notFound(`Page Not Found: ${to.fullPath}`);
    const changeLanguage: Guard = () => i18n.change(splitLocale(to.path).locale);
    const named = await Promise.all((page?.meta.middleware ?? []).map(guardNamed));
    for (const guard of [...pages.guards.before, ...GLOBAL_GUARDS, changeLanguage, ...named, ...pages.guards.resolving]) {
      const answer = await app.runWithContext(() => guard(to, from));
      if (answer === false || useRequestEvent()?.share.redirect) return false;
      if (typeof answer === 'object') {
        pages.markRedirect(to);
        return new RedirectCommand(angular.parseUrl(answer.redirect), answer.replace === undefined ? {} : { replaceUrl: answer.replace });
      }
    }
    if (!page) throw notFound(`Page not found: ${to.fullPath}`);
    await layouts.load(to);
    return true;
  }
  catch (error) {
    failure.show(error);
    // The refused address stands in the browser, so that loading the page again asks for it.
    if (!isServer && !app.isHydrating && window.location.pathname + window.location.search + window.location.hash !== to.fullPath) {
      window.history.pushState(window.history.state, '', to.fullPath);
    }
    return false;
  }
  finally {
    pages.guarding--;
  }
};

async function guardNamed(name: string): Promise<Guard> {
  const load = NAMED_GUARDS[name];
  if (!load) throw new Error(`There is no guard ${name}`);
  return load();
}

/** Which page an address leads to. Angular asks for every page in turn: the last answer is kept. */
let last: { address: string; page: string | undefined } = { address: '', page: undefined };
function pageAt(address: string): string | undefined {
  if (last.address !== address) last = { address, page: resolveAddress(address).matched[0]?.path };
  return last.page;
}

/** The addresses of a page: in every language, and under its other name. */
const matches = ({ path }: PageRecord): UrlMatcher => (segments: UrlSegment[]) =>
  (pageAt(`/${segments.map(segment => encodeURIComponent(segment.path)).join('/')}`) === path ? { consumed: segments } : null);

const toRoute = (page: PageRecord): Route => ({
  matcher: matches(page), title: undefined, loadComponent: () => fetchScript(page.load), canActivate: [passGuards], runGuardsAndResolvers: 'always',
});

/** Angular's routes, made of the page table. An address nobody serves passes the guards too, which answer 404. */
export const ROUTES: Routes = [...PAGES.map(toRoute), { path: '**', canActivate: [passGuards], children: [] }];

/** Keeps a page for another query, and makes a new one for other parameters. */
@Injectable()
export class PageReuse implements RouteReuseStrategy {
  shouldDetach = () => false;
  store = () => {};
  shouldAttach = () => false;
  retrieve = () => null;

  shouldReuseRoute(future: ActivatedRouteSnapshot, current: ActivatedRouteSnapshot): boolean {
    if (future.routeConfig !== current.routeConfig) return false;
    return future.url.length === current.url.length && future.url.every((segment, i) => segment.path === current.url[i]!.path);
  }
}
