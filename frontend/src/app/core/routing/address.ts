import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@app/i18n/locales';
import type { SupportedLocale } from '@app/i18n/locales';
import { PAGES } from '@app/pages/page-table';
import { parseQuery } from './route-location';
import type { PageRecord, RouteLocation } from './route-location';

interface CompiledPage extends PageRecord {
  pattern: RegExp;
  keys: string[];
}

/** `/products/:id/:slug?` as a regular expression. `:rest(.*)*` takes what is left. */
function compile(page: PageRecord): CompiledPage[] {
  return [page.path, page.alias].filter(path => path !== undefined).map((path) => {
    const keys: string[] = [];
    const source = path.split('/').filter(Boolean).map((segment) => {
      const catchAll = /^:(\w+)\(\.\*\)\*?$/.exec(segment);
      if (catchAll) return keys.push(catchAll[1]!), '(?:/(.*))?';
      const param = /^:(\w+)(\?)?$/.exec(segment);
      if (param) return keys.push(param[1]!), param[2] ? '(?:/([^/]+))?' : '/([^/]+)';
      return `/${segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`;
    }).join('');
    return { ...page, path, keys, pattern: new RegExp(`^${source || '/'}/?$`) };
  });
}

const dynamicSegments = (page: PageRecord) => page.path.split('/').filter(segment => segment.startsWith(':')).length;
const COMPILED = PAGES.flatMap(compile).sort((a, b) => dynamicSegments(a) - dynamicSegments(b));
const BY_NAME = new Map(PAGES.map(page => [page.name, page]));

const LOCALE_PREFIX = new RegExp(`^/(${SUPPORTED_LOCALES.filter(code => code !== DEFAULT_LOCALE).join('|')})(?=/|$)`);

function safeDecode(text: string): string {
  try { return decodeURIComponent(text); }
  catch { return text; }
}

export const pageNamed = (name: string): PageRecord | undefined => BY_NAME.get(name.split('___')[0]!);

/** The language an address is in, and the address without it. */
export function splitLocale(path: string): { locale: SupportedLocale; path: string } {
  const match = LOCALE_PREFIX.exec(path);
  return match
    ? { locale: match[1] as SupportedLocale, path: path.slice(match[0].length) || '/' }
    : { locale: DEFAULT_LOCALE, path };
}

/** `path` in a language, whichever it was in. */
export function withLocale(path: string, locale: SupportedLocale): string {
  const bare = splitLocale(path).path;
  if (locale === DEFAULT_LOCALE) return bare;
  return bare === '/' ? `/${locale}` : `/${locale}${bare}`;
}

/** The page an address leads to, with its parameters. */
export function resolveAddress(fullPath: string): RouteLocation {
  const url = new URL(fullPath, 'http://localhost');
  const { locale, path } = splitLocale(url.pathname);
  const base = { path: safeDecode(url.pathname), fullPath: `${url.pathname}${url.search}${url.hash}`, query: parseQuery(url.search), hash: safeDecode(url.hash) };
  for (const page of COMPILED) {
    const match = page.pattern.exec(path);
    if (!match) continue;
    const params = Object.fromEntries(page.keys.map((key, i) => [key, safeDecode(match[i + 1] ?? '')]));
    // A guard may give one visit another layout, so each has its own copy of what the page says of itself.
    return { ...base, name: `${page.name}___${locale}`, params, meta: { ...page.meta }, matched: [{ path: page.path }] };
  }
  return { ...base, name: undefined, params: {}, meta: {}, matched: [] };
}

/** The path of a page by its name, in a language. Empty when no page has the name. */
export function pathOf(name: string, params: Record<string, string | number | undefined>, locale: SupportedLocale): string {
  const page = pageNamed(name);
  if (!page) return '';
  const given = (key: string) => (params[key] === undefined || params[key] === '' ? undefined : String(params[key]));
  const path = page.path
    .replace(/\/:(\w+)\(\.\*\)\*?/g, (_, key) => (given(key) ? `/${given(key)}` : ''))
    .replace(/\/:(\w+)\??/g, (_, key) => (given(key) === undefined ? '' : `/${encodeURIComponent(given(key)!)}`));
  return withLocale(path || '/', (name.split('___')[1] as SupportedLocale | undefined) ?? locale);
}
