import { defineGuard } from '@core/routing/navigation';
import { localeFromPath } from '@shared/i18n/locale-from-path';
import { servedLocale } from '@shared/i18n/tenant-locales';
import { useTenantStore } from '@app/stores/tenant';
import { pageError } from '@app/utils/page-error';

/**
 * Gate for locale prefixes the current tenant does not serve.
 *
 * Every locale of the platform-wide `SUPPORTED_LOCALES` has routes, for every
 * tenant. Without this gate, adding a locale to the platform would immediately
 * expose `/<locale>/**` on every store — English chrome wrapped around
 * untranslated content, and a second indexable URL for every page on tenants
 * that never asked for it.
 *
 * `Tenant.available_locales` is the per-tenant allow-list. Empty means
 * single-language on `defaultLocale`, which is the default, so tenants
 * that predate the field keep exactly the behaviour they had.
 *
 * The locale comes from the ROUTE, via `localeFromPath`: the URL carries it,
 * since only the default locale goes unprefixed.
 *
 * Fail-open: a tenant config that has not resolved yet must not 404 a
 * legitimate page, matching `createSettingGate`.
 */
export default defineGuard((to) => {
  const tenantStore = useTenantStore();

  // Not resolved yet (or resolution failed) — fail open.
  if (!tenantStore.config()) return;

  // This fires only for a prefix that was typed or crawled, which is
  // why a 404 is safe here: nothing routes a legitimate visitor to a
  // locale their store does not serve.
  //
  // That holds because no browser-language redirect exists: one matching
  // `navigator.languages` against the platform's locale list, which cannot see
  // `Tenant.available_locales`, would redirect `/` onto a prefix this guard
  // then 404s.
  const current = localeFromPath(to.path);

  // `servedLocale` is the rule the server locale middleware applies too:
  // a prefix the tenant does not serve is not rendered as itself, and
  // the unprefixed default always is.
  if (servedLocale(current, tenantStore.config()!) !== current) {
    throw pageError({
      status: 404,
      statusText: 'Not Found',
      data: { locale: current, path: to.fullPath },
    });
  }
});
