import { ofetch } from 'ofetch';
import type { $Fetch as OFetch, FetchOptions, FetchRequest, FetchResponse, MappedResponseType, ResponseType } from 'ofetch';
import { InjectionToken } from '@angular/core';
import type { ApiAnswer } from './api-answer';
import { injectApp } from './injector';
import { isServer } from './platform';
import { useRequestEvent } from './request';
import { STOREFRONT_CONTEXT } from './storefront-context';

export type { FetchContext, FetchOptions, FetchRequest, FetchResponse } from 'ofetch';
export { FetchError } from 'ofetch';

type Options<Method extends string, Kind extends ResponseType> = Omit<FetchOptions<Kind>, 'method'> & { method?: Method };

/** ofetch, which knows what the storefront's own API answers (`api-routes.ts`) where a caller does not name the type. */
interface Requests<Whole extends boolean> {
  <const Url extends string, const Method extends string = 'get', Kind extends ResponseType = 'json'>(
    request: Url, options?: Options<Method, Kind>): Promise<Answer<Whole, Read<Kind, ApiAnswer<Url, Method>>>>;
  <T>(request: FetchRequest, options: FetchOptions<'blob' | 'text' | 'arrayBuffer' | 'stream'> & { responseType: 'blob' | 'text' | 'arrayBuffer' | 'stream' }): Promise<Answer<Whole, T>>;
  <T = unknown, Kind extends ResponseType = 'json'>(
    request: FetchRequest, options?: FetchOptions<Kind>): Promise<Answer<Whole, Read<Kind, T>>>;
}
/** Options whose `responseType` the types cannot tell are those of a call that does not give one. */
type Read<Kind extends ResponseType, T> = ResponseType extends Kind ? T : MappedResponseType<Kind, T>;
type Answer<Whole extends boolean, T> = Whole extends true ? FetchResponse<T> : T;

export interface $Fetch extends Requests<false>, Pick<OFetch, 'native'> {
  raw: Requests<true>;
  create: (defaults: FetchOptions) => $Fetch;
}

/** Where the server reaches FastAPI, and the secret that lets it name the store (`src/server.ts`). */
export interface ApiGateway {
  origin: string;
  secret: string;
}
export const API_GATEWAY = new InjectionToken<ApiGateway | null>('API_GATEWAY', { providedIn: 'platform', factory: () => null });

const isOwnApi = (request: FetchRequest): request is string => typeof request === 'string' && request.startsWith('/');

/** On the server a call to the storefront's own API goes to FastAPI, which is told whose store it is for. */
function towardsGateway(visitor: boolean, headers: HeadersInit | undefined): { baseURL?: string; headers: Headers } {
  const gateway = injectApp(API_GATEWAY);
  const event = useRequestEvent();
  const sent = new Headers(headers);
  if (!gateway || !event) return { headers: sent };
  const given = (name: string) => event.headers.get(name);
  const forwarded = visitor ? ['cookie', 'user-agent', 'accept-language', 'referer', 'x-device-class'] : [];
  for (const name of forwarded) if (given(name) && !sent.has(name)) sent.set(name, given(name)!);
  sent.set('x-forwarded-host', given('x-forwarded-host') ?? '');
  sent.set('x-forwarded-proto', given('x-forwarded-proto') ?? 'https');
  sent.set('x-ssr-secret', gateway.secret);
  sent.set('x-request-id', event.context.requestId);
  // The reads of one page share the time the page has.
  sent.set('x-ssr-arrived-at', String(injectApp(STOREFRONT_CONTEXT).arrivedAt));
  return { baseURL: gateway.origin, headers: sent };
}

function fetcher(base: OFetch, visitor: boolean): $Fetch {
  if (!isServer) return base as unknown as $Fetch;
  const send = (request: FetchRequest, options?: FetchOptions) =>
    base(request, isOwnApi(request) ? { ...options, ...towardsGateway(visitor, options?.headers as HeadersInit) } as never : options as never);
  return Object.assign(send, {
    raw: (request: FetchRequest, options?: FetchOptions) =>
      base.raw(request, isOwnApi(request) ? { ...options, ...towardsGateway(visitor, options?.headers as HeadersInit) } as never : options as never),
    native: base.native,
    create: (defaults: FetchOptions, globalOptions?: never) => fetcher(base.create(defaults, globalOptions), visitor),
  }) as unknown as $Fetch;
}

/** ofetch. On the server a path of the storefront goes to FastAPI, without anything of the visitor's. */
export const $fetch: $Fetch = fetcher(ofetch, false);

const asVisitor: $Fetch = fetcher(ofetch, true);
/** {@link $fetch} with the visitor's own cookies and headers while the server draws their page. */
export const useRequestFetch = (): $Fetch => asVisitor;
