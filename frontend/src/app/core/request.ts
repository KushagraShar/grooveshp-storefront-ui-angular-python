import { Injectable, REQUEST, REQUEST_CONTEXT, RESPONSE_INIT, inject } from '@angular/core';
import type { TenantConfig } from '@shared/openapi/types.gen';
import { injectApp } from './injector';
import { isServer } from './platform';
import { STOREFRONT_CONTEXT } from './storefront-context';
import type { StorefrontContext } from './storefront-context';

/** What the server entry shares with the application about one request (`src/server.ts`). */
export interface RequestShare {
  /** The page leads elsewhere: answered instead of any HTML. */
  redirect?: { url: string; status: number };
  /** Part of the page is a fallback, so no cache may keep it. */
  degraded?: boolean;
  /** What the finished page says about the document's head. */
  head?: Promise<{ headTags: string; bodyTagsOpen: string; bodyTags: string; htmlAttrs: string; bodyAttrs: string }>;
}

interface RequestContext {
  readonly tenant: TenantConfig | null;
  /** The page is one for everybody, which a cache keeps. */
  readonly cache: boolean;
  readonly requestId: string;
  /** Part of the page is a fallback, so no cache may keep it. */
  degradedRender?: boolean;
}

function contextOf({ tenant, anonymous, requestId }: StorefrontContext, share: RequestShare): RequestContext {
  return {
    tenant, cache: anonymous, requestId,
    get degradedRender() { return share.degraded ?? false; },
    set degradedRender(isDegraded) { share.degraded = isDegraded; },
  };
}

/** The request a page is drawn for. Only on the server. */
@Injectable({ providedIn: 'root' })
export class RequestEvent {
  private readonly request = inject(REQUEST, { optional: true });
  private readonly response = inject(RESPONSE_INIT, { optional: true });
  readonly share = (inject(REQUEST_CONTEXT, { optional: true }) ?? {}) as RequestShare;
  private readonly storefront = inject(STOREFRONT_CONTEXT);

  readonly context = contextOf(this.storefront, this.share);

  /** Path and query as asked for. */
  get path(): string {
    if (!this.request) return '/';
    const { pathname, search } = new URL(this.request.url);
    return pathname + search;
  }

  get headers(): Headers {
    return this.request?.headers ?? new Headers();
  }

  setStatus(status: number, statusText?: string): void {
    if (!this.response) return;
    this.response.status = status;
    if (statusText) this.response.statusText = statusText;
  }

  setHeader(name: string, value: string): void {
    this.changeHeaders(headers => headers.set(name, value));
  }

  /** Hands the visitor the cookies of an answer the server itself was given while it drew their page. */
  passOnCookies(answer: Headers): void {
    this.changeHeaders(headers => answer.getSetCookie().forEach(cookie => headers.append('set-cookie', cookie)));
  }

  private changeHeaders(change: (headers: Headers) => void): void {
    if (!this.response) return;
    const headers = new Headers(this.response.headers);
    change(headers);
    this.response.headers = headers;
  }
}

/** The request the page is drawn for; `undefined` in the browser. */
export const useRequestEvent = (): RequestEvent | undefined => (isServer ? injectApp(RequestEvent) : undefined);

/** The visitor's request headers, on the server; nothing in the browser. */
export function useRequestHeaders(names?: readonly string[]): Record<string, string> {
  const headers = useRequestEvent()?.headers;
  if (!headers) return {};
  const all = Object.fromEntries(headers.entries());
  return names ? Object.fromEntries(Object.entries(all).filter(([name]) => names.includes(name))) : all;
}

export const useRequestHeader = (name: string): string | undefined => useRequestEvent()?.headers.get(name) ?? undefined;

/** The address of the page as the visitor's browser has it. */
export function useRequestURL(): URL {
  if (!isServer) return new URL(window.location.href);
  return new URL(injectApp(RequestEvent).path, injectApp(STOREFRONT_CONTEXT).origin);
}

export function setResponseStatus(event: RequestEvent | number | undefined, status?: number | string, statusText?: string): void {
  if (!isServer) return;
  if (typeof event === 'number') injectApp(RequestEvent).setStatus(event, status as string | undefined);
  else if (typeof status === 'number') event?.setStatus(status, statusText);
}
