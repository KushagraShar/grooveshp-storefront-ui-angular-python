import { DestroyRef, PendingTasks, computed, inject, isSignal, signal, untracked } from '@angular/core';
import type { Signal, WritableSignal } from '@angular/core';
import { hash } from 'ohash';
import type { ApiAnswer } from './api-answer';
import { useApp } from './app-context';
import type { App } from './app-context';
import { createError } from './error';
import type { AppError } from './error';
import { useRequestFetch } from './http';
import type { $Fetch, FetchOptions } from './http';
import { appInjector, isInInjectionContext } from './injector';
import { onBeforeMount } from './lifecycle';
import { isClient, isServer } from './platform';
import { deepSignal, toValue, watch, writableComputed } from './reactivity';
import type { MaybeSignal, WatchSource } from './reactivity';

export type { AppError } from './error';
export type AsyncDataRequestStatus = 'idle' | 'pending' | 'success' | 'error';
export type AsyncDataRefreshCause = 'initial' | 'refresh:hook' | 'refresh:manual' | 'watch';
export type KeysOf<T> = T extends readonly unknown[] ? string[] : (keyof T & string)[];

export interface AsyncDataOptions<T, D = undefined, R = T, Cached = T> {
  /** Load on the server too. On by default. */
  server?: boolean;
  /** Draw the page before the answer is there. */
  lazy?: boolean;
  /** Load at once, not at the first `execute()`. On by default. */
  immediate?: boolean;
  /** Nothing is loaded while this is false. That it turns true loads nothing by itself. */
  enabled?: MaybeSignal<boolean>;
  /** Track nested values of the answer. */
  deep?: boolean;
  default?: () => D;
  transform?: (input: R) => T | Promise<T>;
  pick?: KeysOf<T>;
  /** Load again when one of these changes. `false`: not even when the address does. */
  watch?: readonly WatchSource<unknown>[] | false;
  /** An answer to use instead of asking. */
  getCachedData?: (key: string, app: App, context: { cause: AsyncDataRefreshCause }) => Cached | undefined;
  /** What a second call does while one is running: replace it, or wait for it. */
  dedupe?: 'cancel' | 'defer';
  timeout?: number;
}

export interface AsyncDataExecuteOptions {
  dedupe?: 'cancel' | 'defer';
  /** Say that it is loading only after this many ms, and let what is there count until then. */
  quietFor?: number;
  cause?: AsyncDataRefreshCause;
  signal?: AbortSignal;
  timeout?: number;
}

export interface AsyncData<T, D = undefined> {
  data: WritableSignal<T | D>;
  pending: Signal<boolean>;
  status: Signal<AsyncDataRequestStatus>;
  error: WritableSignal<AppError | undefined>;
  refresh: (options?: AsyncDataExecuteOptions) => Promise<void>;
  execute: (options?: AsyncDataExecuteOptions) => Promise<void>;
  clear: () => void;
}
/** The parts at once, and a promise of them for whoever wants the answer before going on. */
export type AsyncDataResult<T, D = undefined> = AsyncData<T, D> & Promise<AsyncData<T, D>>;

type Handler<R> = (app: App, options: { signal: AbortSignal }) => Promise<R>;

/** How long a list keeps its old entries for the answer to a new filter, before it shows that it loads: most are faster. */
const QUIET_MS = 300;

/** One answer, shared by everybody who asks for the same key. */
interface Entry {
  data: WritableSignal<unknown>;
  error: WritableSignal<AppError | undefined>;
  status: WritableSignal<AsyncDataRequestStatus>;
  empty: () => unknown;
  handler: Handler<unknown>;
  options: AsyncDataOptions<any, any, any>;
  readers: number;
  running?: { promise: Promise<void>; abort: AbortController };
  /** Something its readers watch has changed, and it is about to be loaded again. */
  isDue?: boolean;
}

const ENTRIES = new WeakMap<App, Map<string, Entry>>();
function entriesOf(app: App): Map<string, Entry> {
  let known = ENTRIES.get(app);
  if (!known) ENTRIES.set(app, known = new Map());
  return known;
}

/** What the server found, while the browser takes its page over; later, what the visit keeps, unless it is asked for anew. */
const fromPayload = (key: string, app: App, { cause }: { cause: AsyncDataRefreshCause }) => {
  if (app.isHydrating) return app.payload.data[key];
  return cause === 'initial' ? app.static.data[key] : undefined;
};
const cachedFor = (app: App, key: string, options: Entry['options'], cause: AsyncDataRefreshCause) =>
  untracked(() => (options.getCachedData ?? fromPayload)(key, app, { cause }));

function pickFrom(value: unknown, keys: readonly string[] | undefined): unknown {
  if (!keys || typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(keys.map(key => [key, (value as Record<string, unknown>)[key]]));
}

/** @param before What a caller whose key changed has read so far: it stays in sight until the new answer comes. */
function entryFor(app: App, key: string, handler: Handler<unknown>, options: Entry['options'], before: unknown): Entry {
  const entries = entriesOf(app);
  let entry = entries.get(key);
  if (!entry) {
    const empty = () => options.default?.();
    const cached = cachedFor(app, key, options, 'initial');
    const start = [cached, before].find(value => value !== undefined) ?? empty();
    entry = {
      data: options.deep ? deepSignal(start) : signal(start), error: signal(undefined),
      status: signal(cached !== undefined ? 'success' : 'idle'), empty, handler, options, readers: 0,
    };
    entries.set(key, entry);
  }
  entry.handler = handler;
  entry.options = options;
  return entry;
}

function stopLoading(entry: Entry, reason: string): void {
  entry.running?.abort.abort(new DOMException(reason, 'AbortError'));
  entry.running = undefined;
}

function execute(app: App, key: string, entry: Entry, given: AsyncDataExecuteOptions = {}): Promise<void> {
  const { options } = entry;
  const cause = given.cause ?? 'refresh:manual';
  if (entry.running && (given.dedupe ?? options.dedupe ?? 'cancel') === 'defer') return entry.running.promise;
  const cached = cachedFor(app, key, options, cause);
  if (cached === undefined && !untracked(() => toValue(options.enabled ?? true))) return Promise.resolve();
  stopLoading(entry, 'Another call for the same data took over');
  if (cached !== undefined) {
    app.payload.data[key] = cached;
    entry.data.set(cached);
    entry.error.set(undefined);
    entry.status.set('success');
    return Promise.resolve();
  }
  const abort = new AbortController();
  const timeout = given.timeout ?? options.timeout;
  const signals = [abort.signal, ...(given.signal ? [given.signal] : []), ...(timeout ? [AbortSignal.timeout(timeout)] : [])];
  const running: NonNullable<Entry['running']> = { abort, promise: Promise.resolve() };
  entry.running = running;
  if (given.quietFor && untracked(entry.data) !== undefined) {
    entry.status.set('success');
    setTimeout(() => { if (entry.running === running) entry.status.set('pending'); }, given.quietFor);
  }
  else {
    entry.status.set('pending');
  }
  const load = async (): Promise<void> => {
    try {
      const answer = await app.runWithContext(() => untracked(() => entry.handler(app, { signal: AbortSignal.any(signals) })));
      const changed = options.transform ? await options.transform(answer) : answer;
      if (entry.running !== running) return entry.running?.promise;
      const value = pickFrom(changed, options.pick);
      app.payload.data[key] = value;
      entry.data.set(value);
      entry.error.set(undefined);
      entry.status.set('success');
    }
    catch (error) {
      if (entry.running !== running) return entry.running?.promise;
      if (error instanceof DOMException && error.name === 'AbortError') return entry.status.set('idle');
      entry.error.set(createError(error as Error));
      entry.data.set(entry.empty());
      entry.status.set('error');
    }
    finally {
      if (entry.running === running) entry.running = undefined;
    }
  };
  running.promise = load();
  return running.promise;
}

function clearEntry(app: App, key: string): void {
  app.payload.data[key] = undefined;
  const entry = entriesOf(app).get(key);
  if (!entry) return;
  stopLoading(entry, 'The data was forgotten');
  entry.data.set(entry.empty());
  entry.error.set(undefined);
  entry.status.set('idle');
}

/**
 * Loads something under a key: once for all who ask for the key, on the server when it draws the page, and not again in the
 * browser that gets that page. `await` it to have the answer before the component is drawn.
 */
export function useAsyncData<R, T = R, D = undefined>(
  key: MaybeSignal<string>, handler: Handler<R>, options?: AsyncDataOptions<T, D, R, NoInfer<T>>,
): AsyncDataResult<T, D>;
export function useAsyncData<R, T = R, D = T>(
  key: MaybeSignal<string>, handler: Handler<R>, options?: AsyncDataOptions<T, D, R, NoInfer<T>>,
): AsyncDataResult<T, D>;
export function useAsyncData<R, T, D>(
  key: MaybeSignal<string>, handler: Handler<R>, options: AsyncDataOptions<T, D, R> = {},
): AsyncDataResult<T, D> {
  const app = useApp();
  const destroyed = isInInjectionContext() ? inject(DestroyRef) : appInjector().get(DestroyRef);
  const inComponent = destroyed !== appInjector().get(DestroyRef);
  const name = computed(() => toValue(key));
  let before: Entry | undefined;
  let keyHasMoved = false;
  const entry = computed(() => {
    const at = name();
    return untracked(() => (before = entryFor(app, at, handler as Handler<unknown>, options, before?.data())));
  });
  const run = (given?: AsyncDataExecuteOptions) => untracked(() => execute(app, name(), entry(), given));
  const { server = true, lazy = false, immediate = true } = options;

  if (isServer) {
    if (server && immediate) {
      const done = appInjector().get(PendingTasks).add();
      void run({ cause: 'initial' }).finally(done);
    }
  }
  else {
    const first = untracked(entry);
    const failedOnServer = app.isHydrating && server && first.error() !== undefined;
    const start = () => run({ cause: 'initial', dedupe: options.dedupe });
    if (!failedOnServer && immediate && first.status() !== 'success') {
      // While the server's HTML is taken over the page must be drawn as the server drew it, so the call waits a moment.
      if (inComponent && (lazy || (app.isHydrating && !server))) onBeforeMount(() => queueMicrotask(() => void start()));
      else void start();
    }
    followChanges();
  }

  function followChanges(): void {
    let current = untracked(name);
    hold(current);
    const stops = [watch(name, (now) => {
      const left = entriesOf(app).get(current);
      const wasUsed = left !== undefined && (left.data() !== undefined || left.running !== undefined);
      hold(now);
      release(current);
      current = now;
      keyHasMoved = true;
      queueMicrotask(() => { keyHasMoved = false; });
      if (options.watch !== false && (immediate || wasUsed)) void run({ cause: 'initial', dedupe: options.dedupe, quietFor: QUIET_MS });
    })];
    if (options.enabled !== undefined && typeof options.enabled !== 'boolean') {
      stops.push(watch(() => toValue(options.enabled!), (enabled) => {
        const { running, status } = entry();
        if (enabled || !running) return;
        stopLoading(entry(), 'Switched off');
        status.set('idle');
      }));
    }
    if (options.watch) stops.push(watch(options.watch, reloadOnce));
    destroyed.onDestroy(() => {
      stops.forEach(stop => stop());
      release(current);
    });
  }
  /** Every reader of a key sees the same change: the first has it loaded again, for all of them. Not if the key moved as well. */
  function reloadOnce(): void {
    const at = untracked(entry);
    if (at.isDue || keyHasMoved) return;
    at.isDue = true;
    queueMicrotask(() => {
      at.isDue = false;
      if (at.readers > 0) void run({ cause: 'watch' });
    });
  }
  /** Counts this caller among the readers of the key it has now, `at`. The entry may be new, or forgotten by its last reader. */
  function hold(at: string): void {
    const entries = entriesOf(app);
    const held = entries.get(at) ?? untracked(entry);
    entries.set(at, held);
    held.readers++;
  }
  /** What nobody on the page reads any more is forgotten, so that it is asked for afresh. */
  function release(at: string): void {
    const left = entriesOf(app).get(at);
    if (!left || --left.readers > 0 || !inComponent) return;
    if (!options.getCachedData) clearEntry(app, at);
    entriesOf(app).delete(at);
  }

  const parts: AsyncData<T, D> = {
    data: writableComputed<T | D>({ get: () => entry().data() as T | D, set: value => untracked(entry).data.set(value) }),
    error: writableComputed({ get: () => entry().error(), set: value => untracked(entry).error.set(value) }),
    status: computed(() => entry().status()),
    pending: computed(() => entry().status() === 'pending'),
    refresh: run,
    execute: run,
    clear: () => untracked(() => clearEntry(app, name())),
  };
  const answer = (lazy && isClient ? Promise.resolve() : (untracked(entry).running?.promise ?? Promise.resolve())).then(() => parts);
  return Object.assign(answer, parts);
}

/** {@link useAsyncData} that lets the page be drawn before the answer is there. */
export const useLazyAsyncData = ((key: MaybeSignal<string>, handler: Handler<unknown>, options?: AsyncDataOptions<unknown, unknown, unknown>) =>
  useAsyncData(key, handler, { ...options, lazy: true })) as typeof useAsyncData;

/** Loads again what these keys hold (or everything on the page). */
export async function refreshNuxtData(keys?: string | string[]): Promise<void> {
  const app = useApp();
  const entries = entriesOf(app);
  const chosen = keys === undefined ? [...entries.keys()] : [keys].flat();
  await Promise.all(chosen.map((key) => {
    const entry = entries.get(key);
    return entry && execute(app, key, entry, { cause: 'refresh:hook' });
  }));
}

/** Forgets what these keys hold (or everything). */
export function clearNuxtData(keys?: string | string[] | ((key: string) => boolean)): void {
  const app = useApp();
  const all = Object.keys(app.payload.data);
  const chosen = keys === undefined ? all : typeof keys === 'function' ? all.filter(keys) : [keys].flat();
  chosen.forEach(key => clearEntry(app, key));
}

// ---- requests -------------------------------------------------------------------------------------------------------------

type Reactive<T> = { [K in keyof T]?: MaybeSignal<T[K]> };
export interface UseFetchOptions<T, D = undefined, R = T, Cached = T>
  extends AsyncDataOptions<T, D, R, Cached>, Omit<FetchOptions, 'timeout' | 'query' | 'params' | 'body' | 'method' | 'headers' | 'onRequest'> {
  key?: MaybeSignal<string>;
  method?: string | Signal<string>;
  query?: MaybeSignal<Reactive<Record<string, unknown>> | undefined>;
  params?: MaybeSignal<Reactive<Record<string, unknown>> | undefined>;
  body?: MaybeSignal<unknown>;
  headers?: MaybeSignal<HeadersInit | undefined>;
  onRequest?: unknown;
  $fetch?: $Fetch;
}
type Address<Url extends string> = Url | (() => Url);
type WithMethod<Method extends string> = { method?: Method | Signal<Method> };

/** The answer's type is the one the caller names, else what `transform` makes of it, else that of the address. */
export interface UseFetch {
  <const Url extends string, T, D = undefined, const Method extends string = 'get'>(
    url: Address<Url>,
    options: UseFetchOptions<T, D, ApiAnswer<Url, Method>, NoInfer<T>> & WithMethod<Method> & { transform: (input: ApiAnswer<Url, Method>) => T | Promise<T> },
  ): AsyncDataResult<T, D>;
  <const Url extends string, D = undefined, const Method extends string = 'get'>(
    url: Address<Url>, options?: UseFetchOptions<ApiAnswer<Url, Method>, D> & WithMethod<Method>,
  ): AsyncDataResult<ApiAnswer<Url, Method>, D>;
  <T = unknown, D = undefined, R = T>(url: MaybeSignal<string>, options?: UseFetchOptions<T, D, R>): AsyncDataResult<T, D>;
  <T = unknown, D = T, R = T>(url: MaybeSignal<string>, options?: UseFetchOptions<T, D, R>): AsyncDataResult<T, D>;
}

const NOT_FOR_FETCH = ['key', 'server', 'lazy', 'immediate', 'enabled', 'deep', 'default', 'transform', 'pick', 'watch', 'getCachedData', 'dedupe', 'timeout', '$fetch'] as const;

/** Signals and getters in a query, read. */
function plain(value: unknown): unknown {
  const read = toValue(value as MaybeSignal<unknown>);
  if (typeof read !== 'object' || read === null || Array.isArray(read)) return read;
  return Object.fromEntries(Object.entries(read).map(([key, one]) => [key, isSignal(one) || typeof one === 'function' ? toValue(one as MaybeSignal<unknown>) : one]));
}

/** {@link useAsyncData} for a request: the key is made of the address and what is sent, and a change of either loads again. */
export const useFetch = ((url: MaybeSignal<string>, options: UseFetchOptions<unknown, unknown, unknown> = {}) => {
  const visitorFetch = useRequestFetch();
  const request = computed(() => toValue(url));
  const sent = computed(() => ({
    method: toValue(options.method), query: plain(options.query ?? options.params), body: plain(options.body),
  }));
  const key = computed(() => (options.key === undefined ? `fetch:${hash([request(), sent()])}` : toValue(options.key)));
  const rest = Object.fromEntries(Object.entries(options).filter(([name]) => !(NOT_FOR_FETCH as readonly string[]).includes(name)));
  const watched = options.watch === false ? undefined : [request, computed(() => hash(sent())), ...(options.watch ?? [])];
  const handler = (_app: App, { signal: aborted }: { signal: AbortSignal }) => {
    const { method, query, body } = sent();
    return (options.$fetch ?? visitorFetch)(request(), { ...rest, method, query, body, params: undefined, headers: toValue(options.headers), signal: aborted } as never);
  };
  // A key made of the request changes with it, which loads by itself.
  return useAsyncData(key, handler as never, { ...options, watch: options.key === undefined ? options.watch : watched });
}) as UseFetch;

/** A {@link useFetch} with options of its own, worked out at each call from the caller's. */
export function createUseFetch(change: (options: UseFetchOptions<unknown, unknown, unknown>) => object): UseFetch {
  return ((url: string, options: UseFetchOptions<unknown, unknown, unknown> = {}) => useFetch(url, { ...options, ...change(options) })) as UseFetch;
}
