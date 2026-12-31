import { computed } from '@angular/core';
import { hasProtocol, joinURL } from 'ufo';
import { useImage } from '@core/image';
import { useRuntimeConfig } from '@core/runtime-config';
import { mediaStreamBaseUrl } from '@shared/utils/media-stream';
import { useTenantStore } from '@app/stores/tenant';

/**
 * Tenant-aware Media Stream base URL.
 *
 * The image provider's base URL (`core/image/providers.ts`) has no per-tenant value,
 * so this resolves the effective one (the tenant's `assetsDomain` when present, else
 * the platform env origin: an infra endpoint, not a merchant credential, so the env
 * fallback is intentional) and callers absolutize `src` BEFORE handing it to the
 * image function. The provider skips its own base when `src` already carries a
 * protocol, so it is never prefixed twice.
 */
export function useMediaStreamBaseUrl() {
  const config = useRuntimeConfig();
  const tenantStore = useTenantStore();

  return computed(() =>
    mediaStreamBaseUrl(tenantStore.assetsDomain(), config.public.mediaStreamPath as string | undefined),
  );
}

/**
 * Absolutize a relative Media Stream ``src`` (e.g.
 * ``media/{schema}/uploads/products/x.jpg``) against the tenant-aware base
 * URL. Already-absolute sources (``http://``/``https://``) pass through
 * unchanged.
 */
export function useMediaStreamSrc(src: string | undefined): string | undefined {
  const baseUrl = useMediaStreamBaseUrl();
  if (!src || hasProtocol(src)) return src;
  return joinURL(baseUrl(), src);
}

/**
 * Drop-in replacement for ``useImage()`` that absolutizes the input
 * against the tenant-aware Media Stream base URL whenever
 * ``{ provider: 'mediaStream' }`` is requested. Every other provider call
 * (``ipx``, ``none``, …) is forwarded untouched.
 */
export function useMediaStreamImage() {
  const img = useImage();
  const baseUrl = useMediaStreamBaseUrl();

  return ((input: string, modifiers?: any, options?: any) => {
    if (options?.provider === 'mediaStream' && input && !hasProtocol(input)) {
      return img(joinURL(baseUrl(), input), modifiers, options);
    }
    return img(input, modifiers, options);
  }) as ReturnType<typeof useImage>;
}
