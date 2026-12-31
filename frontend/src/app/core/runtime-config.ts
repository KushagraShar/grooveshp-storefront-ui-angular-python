import { localizedStoreDescription } from '@shared/utils/store-description';
import { storeSiteName } from '@shared/utils/store-site-name';
import { injectApp } from './injector';
import { STOREFRONT_CONTEXT } from './storefront-context';
import type { PublicConfig } from './storefront-context';

export interface RuntimeConfig {
  public: PublicConfig;
}

/** The configuration a browser may read. Everything else stays with FastAPI. */
export const useRuntimeConfig = (): RuntimeConfig => ({ public: injectApp(STOREFRONT_CONTEXT).publicConfig });

export interface SiteConfig {
  url: string;
  name: string;
  description: string;
  defaultLocale: string;
  currentLocale: string;
}

/** The store as its pages name it to search engines: its own address and name, the platform's without a store. */
export function useSiteConfig(): SiteConfig {
  const { tenant, publicConfig, locale } = injectApp(STOREFRONT_CONTEXT);
  const { site } = publicConfig;
  return {
    url: tenant?.primaryDomain ? `https://${tenant.primaryDomain}` : site.url,
    name: (tenant && storeSiteName(tenant)) || site.name,
    description: (tenant && localizedStoreDescription(tenant, locale)) || site.description,
    defaultLocale: site.defaultLocale,
    currentLocale: locale,
  };
}
