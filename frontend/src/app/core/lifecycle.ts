import { DestroyRef, Injector, afterEveryRender, afterNextRender, inject, runInInjectionContext, signal, untracked } from '@angular/core';
import type { Signal } from '@angular/core';
import { appInjector, isInInjectionContext } from './injector';
import { isClient } from './platform';
import { LoadScope, usePendingDraw } from './suspense';

/** The `asyncSetup` that runs right now. */
interface RunningSetup {
  /** What its component wants done just before it is drawn. */
  readonly beforeDraw: (() => unknown)[];
  /** Resolves once the setup is done; never, if it failed. */
  readonly done: Promise<void>;
}

let runningSetup: RunningSetup | undefined;

/**
 * Runs `callback` once the component is in the page: with an `asyncSetup`, after what that waited for was drawn. Never on
 * the server.
 */
export function onMounted(callback: () => unknown): void {
  if (!isClient) return;
  const injector = inject(Injector);
  const scope = inject(LoadScope, { optional: true });
  let alive = true;
  inject(DestroyRef).onDestroy(() => { alive = false; });
  const run = () => { if (alive) runInInjectionContext(injector, () => untracked(() => void callback())); };
  // A page is made before it is shown: what measures it has to wait.
  const runOnceDrawn = () => {
    if (alive) afterNextRender(() => (scope ? scope.whenShown(run) : run()), { injector });
  };
  if (runningSetup) void runningSetup.done.then(runOnceDrawn);
  else runOnceDrawn();
}

/** Runs `callback` after each time the component was drawn again. Never on the server. */
export function onUpdated(callback: () => unknown): void {
  let first = true;
  afterEveryRender(() => {
    if (!first) void callback();
    first = false;
  });
}

/** Runs `callback` as the component, or whatever owns the injection context, goes away. */
export function onDestroy(callback: () => unknown): void {
  inject(DestroyRef).onDestroy(() => void callback());
}

/** Runs `callback` before the component is first drawn, while its place still holds what the server drew. Never on the server. */
export function onBeforeMount(callback: () => unknown): void {
  if (!isClient) return;
  if (runningSetup) runningSetup.beforeDraw.push(callback);
  else void callback();
}

/** Runs `callback` when the page has nothing urgent left to do, `timeout` ms at the latest. Never on the server. */
export function onIdle(callback: () => unknown, options: { timeout?: number } = {}): void {
  if (!isClient) return;
  if ('requestIdleCallback' in window) window.requestIdleCallback(() => void callback(), options);
  else setTimeout(() => void callback(), 1);
}

/** Resolves once Angular has drawn what changed, and `callback` has run. */
export async function nextRender(callback?: () => unknown): Promise<void> {
  if (isClient) {
    const injector = isInInjectionContext() ? inject(Injector) : appInjector();
    await new Promise<void>(resolve => afterNextRender(() => resolve(), { injector }));
  }
  await callback?.();
}

/** False on the server and while its HTML is taken over, then true: for what only the browser can draw. */
export function useMounted(): Signal<boolean> {
  const mounted = signal(false);
  onMounted(() => mounted.set(true));
  return mounted.asReadonly();
}

/** The inputs of a component as one object whose members are read live, for a function that takes them together. */
export function inputsOf<S extends Record<string, () => unknown>>(inputs: S): { readonly [K in keyof S]: ReturnType<S[K]> } {
  const object = {};
  for (const [name, read] of Object.entries(inputs)) Object.defineProperty(object, name, { get: read, enumerable: true });
  return object as { readonly [K in keyof S]: ReturnType<S[K]> };
}

/**
 * The state of a component that needs its inputs, or what its parents provide, from the start.
 *
 * Inputs have no value while a component is constructed, so `factory` runs when the template first reads the result: the
 * template is `@if (vm(); as vm) { … }`, which also keeps its children from being made before the state they rely on.
 */
export function setup<T extends object>(factory: () => T): () => T {
  const injector = inject(Injector);
  let state: T | undefined;
  return () => (state ??= untracked(() => runInInjectionContext(injector, factory)));
}

/** Runs its argument in the component's injection context, which an `await` leaves: for what registers with the component. */
export type SetupScope = <T>(register: () => T) => T;

/**
 * {@link setup} for a component that has to wait for data before it can draw.
 *
 * Until `factory` is done the result is `undefined` and the template draws nothing; the server holds its answer back for it,
 * and the page outlet the page, so neither shows a half (`usePendingDraw`).
 */
export function asyncSetup<T extends object>(factory: (scope: SetupScope) => Promise<T>): Signal<T | undefined> {
  const injector = inject(Injector);
  const draw = usePendingDraw();
  const state = signal<T | undefined>(undefined);
  const { promise: done, resolve: tellDone } = Promise.withResolvers<void>();
  const own: RunningSetup = { beforeDraw: [], done };
  const scope: SetupScope = (register) => {
    const around = runningSetup;
    runningSetup = own;
    try { return untracked(() => runInInjectionContext(injector, register)); }
    finally { runningSetup = around; }
  };
  let started = false;
  let alive = true;
  inject(DestroyRef).onDestroy(() => { alive = false; });

  return (() => {
    if (!started) {
      started = true;
      untracked(() => void draw(async () => {
        const value = await scope(() => factory(scope));
        if (!alive) return;
        for (const callback of own.beforeDraw) runInInjectionContext(injector, () => untracked(() => void callback()));
        state.set(value);
        tellDone();
      }, 'setup'));
    }
    return state();
  }) as Signal<T | undefined>;
}
