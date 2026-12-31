import { ApplicationRef, Injectable, TransferState, inject, isSignal, makeStateKey, runInInjectionContext } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import type { SupportedLocale } from '@app/i18n/locales';
import { AppFailure } from './error';
import type { AppError } from './error';
import { I18n } from './i18n';
import { appInjector, injectApp } from './injector';
import type { LostPart } from './lazy-component';
import { onIdle } from './lifecycle';
import { isClient, isServer } from './platform';
import { deepSignal } from './reactivity';
import { RequestEvent } from './request';
import type { RouteLocation } from './routing/route-location';
import { STOREFRONT_CONTEXT, hasRenderedPage } from './storefront-context';

/** What the server found out while it drew the page, which the browser starts from instead of asking again. */
export interface Payload {
  serverRendered: boolean;
  /** The page came from the cache every visitor shares. */
  isCached: boolean;
  data: Record<string, any>;
  state: Record<string, unknown>;
  /** The signals of each store (`defineStore`), by its id. In the browser, their plain values. */
  stores: Record<string, Record<string, unknown>>;
  /** The failure shown instead of a page. */
  readonly error: AppError | undefined;
}
type SentPayload = Pick<Payload, 'data' | 'state' | 'stores'>;
const PAYLOAD = makeStateKey<SentPayload>('payload');

/** The moments of the application's life, and events between its parts. */
export interface AppHooks {
  /** Every plugin has run. */
  'app:created': () => unknown;
  /** The first page is about to be drawn. A listener that throws keeps it from being drawn. */
  'app:beforeMount': () => unknown;
  'app:mounted': () => unknown;
  /** The first page is complete and the browser has taken it over. */
  'app:suspense:resolve': () => unknown;
  /** A failure that replaced the page. */
  'app:error': (error: unknown) => unknown;
  /** A failure somewhere in the page. */
  'vue:error': (error: unknown, instance?: unknown, info?: string) => unknown;
  /** A script file of the application could not be fetched. */
  'app:chunkError': (failure: { error: unknown }) => unknown;
  /** A newer version of the application is out. */
  'app:manifest:update': () => unknown;
  /** The guards of a navigation begin. */
  'page:loading:start': () => unknown;
  /** The next page is there, or will not come. */
  'page:loading:end': () => unknown;
  /** The page of a navigation is complete and on screen. */
  'page:finish': () => unknown;
  /** A lazily fetched part of the page did not come. */
  'page:part-lost': (part: LostPart) => unknown;
  'auth:change': (change: any) => unknown;
  'i18n:beforeLocaleSwitch': (change: { newLocale: SupportedLocale; oldLocale: SupportedLocale }) => unknown;
}

/** What plugins add to the application (`return { provide: { api } }` gives `app.$api`). Plugins extend it. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- filled by declaration merging
export interface AppProvided {}

@Injectable({ providedIn: 'root' })
export class AppCore {
  private readonly injector = appInjector();
  private readonly transfer = inject(TransferState);
  private readonly storefront = inject(STOREFRONT_CONTEXT);
  readonly $i18n = inject(I18n);
  private readonly listeners = new Map<string, Set<(...args: never[]) => unknown>>();

  readonly payload: Payload;
  /** Whether the browser is still taking over the server's HTML. */
  isHydrating: boolean;
  /** Only on the server: the request the page is drawn for. */
  readonly ssrContext = isServer ? { event: inject(RequestEvent) } : undefined;
  /** Answers kept for the whole visit. */
  readonly static: { data: Record<string, any> } = { data: {} };

  constructor() {
    const serverRendered = isServer || hasRenderedPage(this.transfer);
    const sent = this.transfer.get(PAYLOAD, { data: {}, state: {}, stores: {} });
    const failure = inject(AppFailure);
    this.payload = { serverRendered, isCached: this.storefront.anonymous, ...sent, get error() { return failure.error(); } };
    this.isHydrating = isClient && this.transfer.hasKey(PAYLOAD);
    if (isServer) this.transfer.onSerialize(PAYLOAD, () => this.serialised());
    failure.onFailure(error => void this.callHook(failure.starting ? 'app:error' : 'vue:error', error));
  }

  /** The base name of a route, without its language: `account-orders`. */
  readonly $routeBaseName = (route: Pick<RouteLocation, 'name'> | null | undefined): string | undefined => route?.name?.split('___')[0];

  runWithContext<T>(fn: () => T): T {
    return runInInjectionContext(this.injector, fn);
  }

  hook<K extends keyof AppHooks>(name: K, listener: AppHooks[K]): () => void {
    const known = this.listeners.get(name) ?? new Set();
    this.listeners.set(name, known.add(listener));
    return () => known.delete(listener);
  }

  /** {@link hook} for the next time alone. */
  hookOnce<K extends keyof AppHooks>(name: K, listener: AppHooks[K]): () => void {
    const stop = this.hook(name, ((...args: Parameters<AppHooks[K]>) => {
      stop();
      return (listener as (...args: Parameters<AppHooks[K]>) => unknown)(...args);
    }) as AppHooks[K]);
    return stop;
  }

  /** Calls the listeners of `name` one after the other. */
  async callHook<K extends keyof AppHooks>(name: K, ...args: Parameters<AppHooks[K]>): Promise<void> {
    for (const listener of [...(this.listeners.get(name) ?? [])]) {
      await this.runWithContext(() => (listener as (...args: Parameters<AppHooks[K]>) => unknown)(...args));
    }
  }

  provide(name: string, value: unknown): void {
    Object.defineProperty(this, `$${name}`, { get: () => value, configurable: true });
  }

  private serialised(): SentPayload {
    const { data, state, stores } = this.payload;
    // A store may hold a `useState`, which goes once.
    const shared = new Set(Object.values(state));
    const plain = (values: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(values).map(([key, value]) => [key, isSignal(value) ? value() : value]));
    const own = Object.entries(stores).map(([id, signals]) =>
      [id, plain(Object.fromEntries(Object.entries(signals).filter(([, one]) => !shared.has(one))))]);
    return { data, state: plain(state), stores: Object.fromEntries(own) };
  }
}

export type App = AppCore & AppProvided;

/** The running application. */
export const useApp = (): App => injectApp(AppCore) as App;

export function tryUseApp(): App | undefined {
  try { return useApp(); }
  catch { return undefined; }
}

// ---- state ----------------------------------------------------------------------------------------------------------

/** A value shared by everybody who names `key`, which the server hands to the browser with the page. */
export function useState<T>(key: string, init?: () => T): WritableSignal<T> {
  const { state } = useApp().payload;
  const known = state[key];
  if (isSignal(known)) return known as WritableSignal<T>;
  // What the server sent is still plain.
  const made = deepSignal((key in state ? known : init?.()) as T);
  state[key] = made;
  return made;
}

/** Empties the states of these names, or those a test picks. */
export function clearState(keys: string | string[] | ((key: string) => boolean)): void {
  const { state } = useApp().payload;
  const chosen = typeof keys === 'function' ? Object.keys(state).filter(keys) : [keys].flat();
  for (const key of chosen) {
    const known = state[key];
    if (isSignal(known)) (known as WritableSignal<unknown>).set(undefined);
  }
}

// ---- plugins ----------------------------------------------------------------------------------------------------------

export interface Plugin {
  name?: string;
  /** `pre` runs before the ordinary ones, `post` after them. */
  enforce?: 'pre' | 'post';
  /** Its place in numbers, instead of `enforce`: lower runs earlier, 0 is an ordinary one, `pre` is -20 and `post` 20. */
  order?: number;
  /** The next plugins do not wait for this one. */
  parallel?: boolean;
  /** Plugins that must be done before this one starts. */
  dependsOn?: string[];
  setup?: (app: App) => unknown;
  hooks?: Partial<AppHooks>;
}

/** Code that runs once as the application starts: a function, or one with a name, an order and hooks. */
export function definePlugin(plugin: Plugin | ((app: App) => unknown)): Plugin {
  return typeof plugin === 'function' ? { setup: plugin } : plugin;
}

const ORDER = { pre: -20, default: 0, post: 20 };
const orderOf = ({ order, enforce }: Plugin) => order ?? ORDER[enforce ?? 'default'];

/**
 * Runs the plugins in their order. One that depends on a later one runs right after it. What a plugin returns under `provide`
 * is on the application from then on.
 */
export async function runPlugins(app: App, plugins: readonly Plugin[]): Promise<void> {
  const ordered = [...plugins].sort((a, b) => orderOf(a) - orderOf(b));
  for (const { hooks = {} } of ordered) {
    for (const [name, listener] of Object.entries(hooks)) app.hook(name as keyof AppHooks, listener as never);
  }
  const known = new Set(ordered.map(({ name }) => name));
  const done = new Set<string>();
  const waiting = new Set<Plugin>();
  const parallel: Promise<void>[] = [];

  const run = async (plugin: Plugin): Promise<void> => {
    const result = await app.runWithContext(() => plugin.setup?.(app)) as { provide?: Record<string, unknown> } | undefined;
    for (const [name, value] of Object.entries(result?.provide ?? {})) app.provide(name, value);
    if (!plugin.name) return;
    done.add(plugin.name);
    const released = [...waiting].filter(isReady);
    released.forEach(one => waiting.delete(one));
    await Promise.all(released.map(start));
  };
  const isReady = ({ dependsOn = [] }: Plugin) => dependsOn.every(name => done.has(name) || !known.has(name));
  const start = async (plugin: Plugin): Promise<void> => {
    if (!isReady(plugin)) waiting.add(plugin);
    else if (plugin.parallel) {
      const running = run(plugin);
      // It is waited for below, maybe long after it failed: until then nobody would be listening.
      running.catch(() => {});
      parallel.push(running);
    }
    else await run(plugin);
  };

  for (const plugin of ordered) await start(plugin);
  // A plugin another one waited for may have been a parallel one, which adds to the list.
  for (const one of parallel) await one;
  await app.callHook('app:created');
}

// ---- the page's life -----------------------------------------------------------------------------------------------------

/** Runs `callback` once the page has been taken over and the browser is idle. Never on the server. */
export function onAppReady(callback: () => unknown, options?: { timeout?: number }): void {
  if (!isClient) return;
  const app = useApp();
  const run = () => onIdle(() => app.runWithContext(callback), options);
  if (app.isHydrating) app.hook('app:suspense:resolve', run);
  else run();
}

/** Loads the application again at `path`, once within `ttl` ms, so that a page that always fails does not loop. */
export function reloadApp(options: { path?: string; ttl?: number; force?: boolean; persistState?: boolean } = {}): void {
  if (!isClient) return;
  const RELOADED = 'app:reload';
  const path = options.path ?? window.location.pathname;
  let last: { path?: string; expires?: number } = {};
  try { last = JSON.parse(sessionStorage.getItem(RELOADED) ?? '{}'); }
  catch { /* storage refused, or not ours */ }
  if (!options.force && last.path === path && (last.expires ?? 0) >= Date.now()) return;
  try { sessionStorage.setItem(RELOADED, JSON.stringify({ path, expires: Date.now() + (options.ttl ?? 10_000) })); }
  catch { /* storage refused */ }
  if (window.location.pathname === path) window.location.reload();
  else window.location.href = path;
}

/** Tells the plugins and the page when the first view is complete. Called by the root component. */
export function announceStart(): void {
  const app = useApp();
  const failure = inject(AppFailure);
  void inject(ApplicationRef).whenStable().then(async () => {
    failure.starting = false;
    app.isHydrating = false;
    await app.callHook('app:suspense:resolve');
  });
  if (isClient) requestAnimationFrame(() => void app.callHook('app:mounted'));
}
