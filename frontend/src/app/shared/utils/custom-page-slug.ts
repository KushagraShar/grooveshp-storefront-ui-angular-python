import { SUPPORTED_LOCALES } from '@app/i18n/locales';
import { STATIC_LAYOUT_ROUTES } from './static-layout-routes';

/**
 * First path segments that something other than a custom page answers on
 * a storefront host, so a layout named after one could never be served
 * at `/<name>`:
 *
 * - the top-level routes of the app's pages and of the server, its API
 *   and the directories in `public/`;
 * - the locale prefixes: `/en` is a home page;
 * - the agent gateway's paths, which each store's ingress routes to the
 *   gateway before the storefront sees them
 *   (grooveshop-infrastructure, `overlays/<env>/tenants/<store>/ingress.yaml`).
 *
 * A segment with a dot or an underscore (`rss.xml`, `_builder`, `_health`)
 * already fails the slug format and needs no entry.
 */
const ROUTE_SEGMENTS: readonly string[] = [
  // app/pages
  'about',
  'alerts',
  'account',
  'blog',
  'cart',
  'checkout',
  'contact',
  'cookies-policy',
  'email',
  'feedback',
  'gift-cards',
  'info',
  'loyalty-program',
  'newsletter',
  'offers',
  'privacy-policy',
  'products',
  'return-policy',
  'search',
  'terms-of-use',
  'vision',
  'withdrawal',
  // the server's own routes and its API
  'auth',
  'api',
  // public/ and the static mounts of the server
  'img',
  'maps',
  'openapi',
  'platform-favicon',
  'screenshots',
  // the agent gateway
  'acp',
  'chat',
  'feeds',
  'mcp',
  ...SUPPORTED_LOCALES,
];

/**
 * Every first path segment a custom page cannot take, sorted: the segments
 * above and the page types a static route renders (`STATIC_LAYOUT_ROUTES`,
 * of every design), which that route answers. The builder catalogue carries
 * it as `reservedSegments`, so Django refuses a page key no address serves
 * from this list and never from a copy.
 */
export const RESERVED_SEGMENTS: readonly string[] = [
  ...new Set([...ROUTE_SEGMENTS, ...Object.keys(STATIC_LAYOUT_ROUTES)]),
].toSorted();

/**
 * What a custom page's address is made of: one segment of lowercase letters,
 * digits and hyphens. The catalogue serves its source (`pageSlugPattern`),
 * so Django reads the rule and keeps no copy.
 */
export const CUSTOM_PAGE_SLUG_PATTERN = /^[a-z0-9-]+$/;

const RESERVED_SEGMENT_SET: ReadonlySet<string> = new Set(RESERVED_SEGMENTS);

/**
 * Whether `slug` names a custom page: a plain lowercase-kebab segment
 * that no static route, locale or service already answers, and that is
 * not a page type a static route renders (`STATIC_LAYOUT_ROUTES`).
 *
 * The catch-all `/[slug]` page uses it as its `validate`, so anything
 * else is a 404 before a layout is fetched, and the sitemap lists a
 * published layout at `/<pageType>` only when it passes.
 */
export function isCustomPageSlug(slug: unknown): slug is string {
  return typeof slug === 'string' && CUSTOM_PAGE_SLUG_PATTERN.test(slug) && !RESERVED_SEGMENT_SET.has(slug);
}
