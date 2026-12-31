import { InjectionToken, TransferState, inject, makeStateKey } from '@angular/core';
import type { TenantConfig } from '@shared/openapi/types.gen';
import type { UserSession } from './session';

/** What of the configuration every browser may read (`backend/app/gateway/public_config.py`). */
export interface PublicConfig {
  appTitle: string;
  environment: string;
  baseUrl: string;
  djangoHostName: string;
  djangoUrl: string;
  googleGsiEnable: boolean;
  i18n: { baseUrl: string };
  mapsTileJsonUrl: string;
  mediaStreamOrigin: string;
  mediaStreamPath: string;
  static: { origin: string };
  version: string;
  site: { url: string; name: string; description: string; defaultLocale: string };
}

/** What a page starts from: the store, the language, the visitor. FastAPI writes it (`backend/app/gateway/page_context.py`). */
export interface StorefrontContext {
  tenant: TenantConfig | null;
  tenantHost: string;
  origin: string;
  locale: string;
  deviceClass: string;
  /** The page is cached and shown to everybody, so it is drawn for nobody. */
  anonymous: boolean;
  session: UserSession;
  colorMode: string;
  nonce: string | null;
  requestId: string;
  /** The build the page came with. */
  buildId: string;
  /** What search engines may do with the page. */
  robots: string;
  arrivedAt: number;
  publicConfig: PublicConfig;
  /** The page shows this failure instead of its address. */
  error: { status: number; statusText?: string; message?: string; data?: unknown } | null;
}

const CONTEXT_STATE = makeStateKey<StorefrontContext>('storefront-context');

/** Given by the server entry with a request, and by `main.ts` in a browser that was handed no rendered page. */
export const GIVEN_CONTEXT = new InjectionToken<StorefrontContext | undefined>('GIVEN_CONTEXT', { providedIn: 'platform', factory: () => undefined });

export const STOREFRONT_CONTEXT = new InjectionToken<StorefrontContext>('STOREFRONT_CONTEXT', {
  providedIn: 'root',
  factory: () => {
    const state = inject(TransferState);
    const given = inject(GIVEN_CONTEXT);
    if (!given) {
      const sent = state.get(CONTEXT_STATE, undefined);
      if (!sent) throw new Error('The page came without its storefront context');
      return sent;
    }
    // The browser is told what it may know: the nonce stays between the two servers.
    state.set(CONTEXT_STATE, { ...given, nonce: null });
    return given;
  },
});

/** Whether the server sent a rendered page along, which the browser is now taking over. */
export const hasRenderedPage = (state: TransferState): boolean => state.hasKey(CONTEXT_STATE);
