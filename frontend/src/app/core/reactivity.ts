import {
  DestroyRef, EnvironmentInjector, Injector, PLATFORM_ID, afterNextRender, computed, createEnvironmentInjector, effect, inject, isSignal, linkedSignal,
  runInInjectionContext, signal, untracked,
} from '@angular/core';
import type { Signal, WritableSignal } from '@angular/core';
import { createWatch } from '@angular/core/primitives/signals';
import { isPlatformServer } from '@angular/common';
import { appInjector, isInInjectionContext } from './injector';

/** A value, or a signal or getter that gives it. What a composable takes when its input may change. */
export type MaybeSignal<T> = T | Signal<T> | (() => T);

/** Reads a {@link MaybeSignal}. */
export function toValue<T>(source: MaybeSignal<T>): T {
  return typeof source === 'function' ? (source as () => T)() : source;
}

/** A computed signal that can be written: `set` decides what a write does. */
export function writableComputed<T>(options: { get: () => T; set: (value: T) => void }): WritableSignal<T> {
  const read = computed(options.get);
  return Object.assign(read, {
    set: options.set,
    update: (change: (value: T) => T) => options.set(change(untracked(read))),
    asReadonly: () => read,
  }) as unknown as WritableSignal<T>;
}

/**
 * False until one of `sources` gives something else than it did when the result was first read, then true for good.
 *
 * For a part of the page that is not live yet (`@defer (…; hydrate when changed())`): it keeps what the server drew until it
 * goes live, so it has to as soon as what it is drawn from changes, such as the language.
 */
export function hasChanged(...sources: (() => unknown)[]): Signal<boolean> {
  return linkedSignal<readonly unknown[], boolean>({
    source: () => sources.map(read => read()),
    computation: (now, before) => !!before && (before.value || now.some((value, at) => !Object.is(value, before.source[at]))),
  }).asReadonly();
}

export type WatchSource<T> = Signal<T> | (() => T);
type WatchedValues<S extends readonly unknown[]> = { [K in keyof S]: S[K] extends () => infer V ? V : never };
type WatchedPreviousValues<S extends readonly unknown[], Immediate> =
  { [K in keyof S]: S[K] extends () => infer V ? (Immediate extends true ? V | undefined : V) : never };
export type OnCleanup = (cleanup: () => void) => void;

export interface WatchOptions<Immediate = boolean> {
  /** Run once with the current value, before `watch` returns. */
  immediate?: Immediate;
  /** Follow every nested value of a reactive object, not only its identity. */
  deep?: boolean;
  /** Stop after the first run. */
  once?: boolean;
  /**
   * When a change is told: with the next drawing (`pre`, the default), after it (`post`), or before anything else that waits
   * for the code that made it (`sync`), which also holds on the server.
   */
  flush?: 'pre' | 'post' | 'sync';
}

export type StopWatch = () => void;

function track(value: unknown, seen = new Set<unknown>()): void {
  if (typeof value !== 'object' || value === null || seen.has(value)) return;
  seen.add(value);
  if (value instanceof Map || value instanceof Set) value.forEach(entry => track(entry, seen));
  else for (const key of Object.keys(value)) track((value as Record<string, unknown>)[key], seen);
}

const NOT_GIVEN = Symbol('not given');
/** Angular's codes for a required `input` and a required `model` that have no value yet. */
const NOT_GIVEN_YET = new Set([950, 952]);

/** The value now, unless it is that of a required input or model of a component still being made. */
function readIfGiven(read: () => unknown): unknown {
  try {
    return untracked(read);
  }
  catch (error) {
    if (NOT_GIVEN_YET.has(Math.abs((error as { code?: number }).code ?? 0))) return NOT_GIVEN;
    throw error;
  }
}

/** Runs `step` now, and in a microtask whenever a signal it read changes. */
function followAtOnce(step: () => void): { destroy: () => void } {
  const watching = createWatch(step, one => queueMicrotask(() => one.run()), true);
  watching.run();
  return watching;
}

/**
 * Runs `callback` when `source` changes. The callback itself is not tracked.
 *
 * On the server only an `immediate` run happens: a render answers once, so nothing changes after it.
 */
export function watch<const S extends readonly WatchSource<unknown>[], Immediate extends boolean = false>(
  sources: S,
  callback: (values: WatchedValues<S>, previous: WatchedPreviousValues<S, Immediate>, onCleanup: OnCleanup) => unknown,
  options?: WatchOptions<Immediate>,
): StopWatch;
export function watch<T, Immediate extends boolean = false>(
  source: WatchSource<T>,
  callback: (value: T, previous: Immediate extends true ? T | undefined : T, onCleanup: OnCleanup) => unknown,
  options?: WatchOptions<Immediate>,
): StopWatch;
export function watch(
  source: WatchSource<unknown> | readonly WatchSource<unknown>[],
  callback: (value: never, previous: never, onCleanup: OnCleanup) => unknown,
  options: WatchOptions = {},
): StopWatch {
  const many = Array.isArray(source);
  const read = many
    ? () => (source as readonly WatchSource<unknown>[]).map(one => one())
    : (source as WatchSource<unknown>);
  const changed = (next: unknown, last: unknown) =>
    options.deep
    || (many ? (next as unknown[]).some((value, i) => !Object.is(value, (last as unknown[])[i])) : !Object.is(next, last));

  let cleanup: (() => void) | undefined;
  let previous: unknown = readIfGiven(read);
  let stopped = false;
  let handle: { destroy: () => void } | undefined;

  const stop = () => {
    stopped = true;
    handle?.destroy();
    cleanup?.();
    cleanup = undefined;
  };
  const tell = (value: unknown, last: unknown) => untracked(() => {
    if (stopped) return;
    cleanup?.();
    cleanup = undefined;
    callback(value as never, last as never, (fn) => { cleanup = fn; });
    if (options.once) stop();
  });

  const inContext = isInInjectionContext();
  const injector = inContext ? inject(Injector) : appInjector();
  const onServer = isPlatformServer(injector.get(PLATFORM_ID));
  // Before the first run, which may end the scope it is in.
  if (inContext) inject(DestroyRef).onDestroy(stop);
  const given = previous !== NOT_GIVEN;
  if (options.immediate && given) tell(previous, many ? [] : undefined);
  const isSync = options.flush === 'sync';
  if (stopped || (onServer && !isSync && (given || !options.immediate))) return stop;

  const run = options.flush === 'post'
    ? (value: unknown, last: unknown) => void afterNextRender(() => tell(value, last), { injector })
    : tell;
  let started = !options.deep;
  const step = () => {
    const value = read();
    if (options.deep) track(value);
    if (previous === NOT_GIVEN) {
      previous = value;
      started = true;
      if (options.immediate) run(value, many ? [] : undefined);
      return;
    }
    if (!changed(value, previous)) return;
    const last = previous;
    previous = value;
    if (!options.deep || started) run(value, last);
    started = true;
  };
  handle = isSync ? followAtOnce(step) : effect(step, { injector: inContext ? undefined : injector });
  return stop;
}

/** Runs `run` now and again whenever a signal it read changes. */
export function watchEffect(run: (onCleanup: OnCleanup) => void): StopWatch {
  const handle = effect(onCleanup => run(onCleanup), { injector: isInInjectionContext() ? undefined : appInjector() });
  return () => handle.destroy();
}

const PROXIES = new WeakMap<object, object>();
const RAW = Symbol('raw');

/** The plain object behind a {@link reactiveState}. */
export function toRaw<T>(value: T): T {
  return (typeof value === 'object' && value !== null && (value as { [RAW]?: T })[RAW]) || value;
}

/** One version counter per property that somebody read, and one for the set of properties. */
class PropertyVersions {
  private readonly versions = new Map<PropertyKey, WritableSignal<number>>();
  private readonly shape = signal(0);

  read(key: PropertyKey): void {
    let version = this.versions.get(key);
    if (!version) this.versions.set(key, version = signal(0));
    version();
  }

  readShape(): void {
    this.shape();
  }

  changed(key: PropertyKey, shapeToo: boolean): void {
    this.versions.get(key)?.update(n => n + 1);
    if (shapeToo) this.shape.update(n => n + 1);
  }
}

function isTrackable(value: unknown): value is object {
  if (typeof value !== 'object' || value === null || isSignal(value)) return false;
  if (Array.isArray(value) || value instanceof Map || value instanceof Set) return true;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

type SignalValue<T> = T extends Signal<infer V> ? V : T;
type HoldsSignal<T> = true extends { [K in keyof T]: T[K] extends Signal<unknown> ? true : false }[keyof T] ? true : false;
/** What {@link reactiveState} makes of an object: a signal in it is read and written as its value. */
export type StateOf<T> = HoldsSignal<T> extends true ? { [K in keyof T]: SignalValue<T[K]> } : T;

/**
 * An object whose properties can be read and written as usual, each read being tracked like a signal's.
 * For state that is edited field by field, such as a form. Objects inside it are tracked too, and signals read.
 */
export function reactiveState<T extends object>(target: T): StateOf<T> {
  const raw = toRaw(target);
  if (!isTrackable(raw)) return raw as StateOf<T>;
  const known = PROXIES.get(raw);
  if (known) return known as StateOf<T>;
  const proxy = raw instanceof Map || raw instanceof Set ? reactiveCollection(raw) : reactiveObject(raw);
  PROXIES.set(raw, proxy);
  return proxy as StateOf<T>;
}

const nested = (value: unknown) => (isTrackable(value) ? reactiveState(value) : value);

function reactiveObject(raw: object): object {
  const versions = new PropertyVersions();
  return new Proxy(raw, {
    get(target, key, receiver) {
      if (key === RAW) return target;
      const value = Reflect.get(target, key, receiver);
      if (typeof value === 'function' && !Object.hasOwn(target, key)) return value;
      if (isSignal(value) && !Array.isArray(target)) return nested(value());
      versions.read(key);
      return nested(value);
    },
    set(target, key, value) {
      const next = toRaw(value);
      const isNew = !Object.hasOwn(target, key);
      const lengthBefore = Array.isArray(target) ? target.length : 0;
      const before = Reflect.get(target, key);
      if (isSignal(before) && !isSignal(next) && !Array.isArray(target)) {
        (before as WritableSignal<unknown>).set(next);
        return true;
      }
      const done = Reflect.set(target, key, next);
      const grew = Array.isArray(target) && target.length !== lengthBefore;
      if (isNew || grew || !Object.is(before, next)) untracked(() => {
        versions.changed(key, isNew || grew);
        if (grew && key !== 'length') versions.changed('length', false);
      });
      return done;
    },
    deleteProperty(target, key) {
      const had = Object.hasOwn(target, key);
      const done = Reflect.deleteProperty(target, key);
      if (had) untracked(() => versions.changed(key, true));
      return done;
    },
    has(target, key) {
      versions.read(key);
      return Reflect.has(target, key);
    },
    ownKeys(target) {
      versions.readShape();
      return Reflect.ownKeys(target);
    },
  });
}

/** Map and Set keep their entries in internal slots, so every method runs on the raw collection; one version covers all. */
function reactiveCollection(raw: Map<unknown, unknown> | Set<unknown>): object {
  const version = signal(0);
  const WRITES = new Set<PropertyKey>(['set', 'add', 'delete', 'clear']);
  return new Proxy(raw, {
    get(target, key) {
      if (key === RAW) return target;
      if (!WRITES.has(key)) version();
      const value = Reflect.get(target, key, target);
      if (typeof value !== 'function') return value;
      return (...args: unknown[]) => {
        const result = value.apply(target, args);
        if (WRITES.has(key)) version.update(n => n + 1);
        return result === target ? reactiveState(target) : result;
      };
    },
  });
}

/** A writable signal whose object value is itself reactive: `items().push(x)` and `form().name = 'x'` are seen. */
export function deepSignal<T>(initial: T): WritableSignal<T>;
export function deepSignal<T>(): WritableSignal<T | undefined>;
export function deepSignal<T>(initial?: T): WritableSignal<T | undefined> {
  const wrap = (value: T | undefined) => nested(value) as T | undefined;
  const inner = signal(wrap(initial));
  const { set } = inner;
  inner.set = value => set.call(inner, wrap(value));
  inner.update = change => inner.set(change(untracked(inner)));
  return inner;
}

/** Follows `source`, at most once per `delay` of quiet. */
export function debouncedSignal<T>(source: Signal<T>, delay: number): Signal<T> {
  const settled = signal(untracked(source));
  watch(source, (value, _previous, onCleanup) => {
    const timer = setTimeout(() => settled.set(value), delay);
    onCleanup(() => clearTimeout(timer));
  });
  return settled.asReadonly();
}

/** {@link watch} that waits until nothing has changed for `debounce` ms. */
export function watchDebounced<T>(source: WatchSource<T>, callback: (value: T, previous: T) => unknown, options: { debounce: number }): StopWatch {
  return watch(source, (value, previous, onCleanup) => {
    const timer = setTimeout(() => void callback(value, previous), options.debounce);
    onCleanup(() => clearTimeout(timer));
  });
}

/** Keeps {@link reactiveState} from wrapping `value`: for a map, an editor and other objects with a life of their own. */
export function markRaw<T extends object>(value: T): T {
  PROXIES.set(value, value);
  return value;
}

/** The signal without its setters. */
export const asReadonly = <T>(source: Signal<T> | WritableSignal<T>): Signal<T> => ('asReadonly' in source ? source.asReadonly() : source);

/** A signal for a property of an object that is itself tracked. */
export function toRef<T extends object, K extends keyof T>(source: T, key: K): WritableSignal<T[K]> {
  return writableComputed({ get: () => source[key], set: (value) => { source[key] = value; } });
}

export interface EffectScope {
  readonly active: boolean;
  run: <T>(make: () => T) => T;
  stop: () => void;
}

/** Watchers that end together, before the component or the application they were made in does. */
export function effectScope(_detached = true): EffectScope {
  const scope = createEnvironmentInjector([], isInInjectionContext() ? inject(EnvironmentInjector) : appInjector());
  return { get active() { return !scope.destroyed; }, run: make => runInInjectionContext(scope, make), stop: () => scope.destroy() };
}

/** What is being made now, a component or a scope, to add watchers to later. They end with it. */
export function getCurrentScope(): EffectScope {
  const injector = inject(Injector);
  let isActive = true;
  inject(DestroyRef).onDestroy(() => { isActive = false; });
  return { get active() { return isActive; }, run: make => runInInjectionContext(injector, make), stop: () => undefined };
}
