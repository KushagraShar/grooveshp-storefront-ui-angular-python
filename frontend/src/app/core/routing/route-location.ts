import type { Type } from '@angular/core';

/** Where a link or a navigation goes, as the application writes it. */
export interface RouteLocationObject {
  /** A route name of the route table, without the language: `account-orders-id`. */
  name?: string;
  path?: string;
  params?: Record<string, string | number | undefined>;
  query?: RouteQueryInput;
  hash?: string;
  replace?: boolean;
  state?: Record<string, unknown>;
}
export type RouteQueryValue = string | number | boolean | null | undefined;
export type RouteQueryInput = Record<string, RouteQueryValue | RouteQueryValue[]>;
export type RouteLocationRaw = string | RouteLocationObject;

export type LocationQuery = Record<string, string | null | (string | null)[]>;

/** What a page says of itself beside its address. */
export interface RouteMeta {
  /** The layout around the page; `false` for none. */
  layout?: string | false;
  /** The guards a visitor has to pass, by the name of their file in `middleware/`. */
  middleware?: readonly string[];
  /** Search engines are kept off the page. */
  robots?: false;
  /** What of the page's address a visitor who has to sign in is brought back to. Its path unless it says otherwise. */
  signInReturn?: 'path-and-query' | 'nowhere';
  /** Whether the header and footer the store built are drawn around the page. */
  groupSections?: boolean;
}

/** The address the application shows, resolved against the route table. */
export interface RouteLocation {
  name: string | undefined;
  path: string;
  fullPath: string;
  params: Record<string, string>;
  query: LocationQuery;
  hash: string;
  meta: RouteMeta;
  redirectedFrom?: RouteLocation;
  /** The pages the address matches: one, or none for an address nobody serves. */
  matched: readonly { path: string }[];
}

/** One page: its name, its address pattern (`/products/:id/:slug?`), and what its layout and guards read. */
export interface PageRecord {
  name: string;
  path: string;
  alias?: string;
  meta: RouteMeta;
  /** Whether an address that fits the pattern is one of the page's. */
  validate?: (to: RouteLocation) => boolean;
  /** Fetches the page's script. */
  load: () => Promise<Type<unknown>>;
}

/** Route names, each with the parameters its address takes. */
export type RouteMapI18n = Record<string, Record<string, string | number | undefined>>;

const isExternal = (url: string) => /^([a-z][a-z\d+.-]*:|\/\/)/i.test(url);
export { isExternal as isExternalUrl };

export function parseQuery(search: string): LocationQuery {
  const query: LocationQuery = {};
  for (const [key, value] of new URLSearchParams(search)) {
    const before = query[key];
    query[key] = before === undefined ? value : [...(Array.isArray(before) ? before : [before]), value];
  }
  return query;
}

/** Encodes a query: a comma, a colon and the like stay readable. */
export function stringifyQuery(query: RouteQueryInput | undefined): string {
  const encode = (text: string) => encodeURIComponent(text)
    .replace(/%2C/gi, ',').replace(/%3A/gi, ':').replace(/%2F/gi, '/').replace(/%40/gi, '@').replace(/%24/gi, '$').replace(/%20/g, '+');
  const parts: string[] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    for (const one of Array.isArray(value) ? value : [value]) {
      if (one === undefined) continue;
      parts.push(one === null ? encode(key) : `${encode(key)}=${encode(String(one))}`);
    }
  }
  return parts.length ? `?${parts.join('&')}` : '';
}
