import { hasProtocol } from 'ufo';
import { useRequestURL } from '@core/request';
import { useTenantStore } from '@app/stores/tenant';

/**
 * Relativize same-origin absolute asset URLs.
 *
 * Tenant rows store absolute URLs (Django URLField), but an absolute
 * `src` is another origin to the image function, which then serves the file
 * unoptimised, with no WebP/AVIF and no responsive variants. Stripping the
 * tenant's own origin turns it back into a public-directory path the image
 * service can process; any other origin (assetsDomain, external) passes through
 * untouched.
 */
export function useTenantAssetSrc() {
  const tenantStore = useTenantStore();
  const requestUrl = useRequestURL();

  const relativize = (src: string): string => {
    if (!src || !hasProtocol(src)) return src;
    try {
      const url = new URL(src);
      const ownHosts = new Set([tenantStore.primaryDomain(), requestUrl.host].filter(Boolean));
      if (ownHosts.has(url.host)) {
        return url.pathname + url.search;
      }
    } catch {
      // Malformed URL — leave it for the provider to handle.
    }
    return src;
  };

  return { relativize };
}
