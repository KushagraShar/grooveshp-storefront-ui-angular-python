import { DestroyRef, ElementRef, computed, inject, runInInjectionContext, signal, untracked } from '@angular/core';
import type { Signal, WritableSignal } from '@angular/core';
import { Viewport } from './device';
import { appInjector, injectApp, isInInjectionContext } from './injector';
import { onMounted, useMounted } from './lifecycle';
import { isClient } from './platform';
import { toValue, watch, writableComputed } from './reactivity';
import type { MaybeSignal, WatchSource } from './reactivity';

// Browser events and measurements as signals, each ended with whoever asked for it. On the server they stand still.
export { useMounted } from './lifecycle';

export type Stop = () => void;
const NOTHING: Stop = () => {};

/** Ends `stop` with the component, or whatever owns the injection context. Outside of one, the caller ends it. */
function endWithOwner(stop: Stop): Stop {
  if (isInInjectionContext()) inject(DestroyRef).onDestroy(stop);
  return stop;
}

// ---- elements ----------------------------------------------------------------------------------------------------------------

export type ElementLike<E extends Element = Element> = E | ElementRef<E> | null | undefined;
export type ElementTarget<E extends Element = Element> = MaybeSignal<ElementLike<E>>;
/** One element, several, or a signal of several. */
export type ElementTargets<E extends Element = Element> = ElementTarget<E> | readonly ElementTarget<E>[] | Signal<readonly E[]>;

/** The element behind an `ElementRef`, a signal of one, or itself. Of a component it is the one it draws: its own tag takes no room. */
export function unrefElement<E extends Element = HTMLElement>(target: ElementTarget<E>): E | undefined {
  const value = toValue(target as MaybeSignal<ElementLike<E>>);
  let element: Element | null | undefined = value instanceof ElementRef ? value.nativeElement : value;
  while (element?.hasAttribute('data-host')) element = element.firstElementChild;
  return (element ?? undefined) as E | undefined;
}

/** Runs `attach` for the elements while they exist, and what it returned when they change or the owner goes. */
export function whileThere<E extends Element>(targets: ElementTargets<E>, attach: (elements: E[]) => Stop): Stop {
  if (!isClient) return NOTHING;
  const list = () => [toValue(targets as MaybeSignal<ElementTarget<E> | readonly ElementTarget<E>[]>)].flat() as ElementTarget<E>[];
  const found = computed(() => list().map(target => unrefElement(target)).filter(element => element !== undefined), {
    equal: (a, b) => a.length === b.length && a.every((element, i) => element === b[i]),
  });
  let detach: Stop | undefined;
  const stopWatching = watch(found, (elements) => {
    detach?.();
    detach = elements.length ? attach(elements) : undefined;
  }, { immediate: true });
  return endWithOwner(() => {
    stopWatching();
    detach?.();
    detach = undefined;
  });
}

export type ResizeCallback = (entries: readonly ResizeObserverEntry[], observer: ResizeObserver) => void;

export function useResizeObserver(
  target: ElementTargets, callback: ResizeCallback, options?: ResizeObserverOptions,
): { stop: Stop } {
  return {
    stop: whileThere(target, (elements) => {
      const observer = new ResizeObserver(callback);
      elements.forEach(element => observer.observe(element, options));
      return () => observer.disconnect();
    }),
  };
}

export function useMutationObserver(target: ElementTarget, callback: MutationCallback, options: MutationObserverInit): { stop: Stop } {
  return {
    stop: whileThere(target, (elements) => {
      const observer = new MutationObserver(callback);
      elements.forEach(element => observer.observe(element, options));
      return () => observer.disconnect();
    }),
  };
}

export interface IntersectionOptions {
  root?: ElementTarget;
  rootMargin?: MaybeSignal<string>;
  threshold?: number | number[];
}

/** `pause` and `resume` start it anew: a new observer reports where everything is now. */
export function useIntersectionObserver(
  target: ElementTargets, callback: IntersectionObserverCallback, options: IntersectionOptions = {},
): { stop: Stop; pause: Stop; resume: Stop } {
  const margin = computed(() => toValue(options.rootMargin ?? '0px'));
  let stop = NOTHING;
  let ended = false;
  const start = () => {
    stop = whileThere(target, (elements) => {
      const observer = new IntersectionObserver(callback, {
        root: unrefElement(options.root), rootMargin: untracked(margin), threshold: options.threshold ?? 0,
      });
      elements.forEach(element => observer.observe(element));
      return () => observer.disconnect();
    });
  };
  start();
  const stopMargin = isClient && options.rootMargin !== undefined
    ? watch(margin, () => {
        stop();
        if (!ended) start();
      })
    : NOTHING;
  return {
    pause: () => stop(),
    resume: () => {
      stop();
      if (!ended) start();
    },
    stop: endWithOwner(() => {
      ended = true;
      stopMargin();
      stop();
    }),
  };
}

/** Whether the element is in view. */
export function useElementVisibility(target: ElementTarget, options: IntersectionOptions & { initialValue?: boolean } = {}): Signal<boolean> {
  const visible = signal(options.initialValue ?? false);
  useIntersectionObserver(target, (entries) => {
    const latest = entries.reduce((a, b) => (b.time >= a.time ? b : a));
    visible.set(latest.isIntersecting);
  }, options);
  return visible.asReadonly();
}

export function useElementSize(
  target: ElementTarget, initial = { width: 0, height: 0 }, options: ResizeObserverOptions = {},
): { width: Signal<number>; height: Signal<number> } {
  const width = signal(initial.width);
  const height = signal(initial.height);
  useResizeObserver(target, ([entry]) => {
    const boxes = options.box === 'border-box' ? entry!.borderBoxSize : options.box === 'device-pixel-content-box' ? entry!.devicePixelContentBoxSize : entry!.contentBoxSize;
    width.set(boxes.reduce((sum, { inlineSize }) => sum + inlineSize, 0));
    height.set(boxes.reduce((sum, { blockSize }) => sum + blockSize, 0));
  }, options);
  watch(() => unrefElement(target), (element) => {
    if (element) return;
    width.set(initial.width);
    height.set(initial.height);
  });
  return { width: width.asReadonly(), height: height.asReadonly() };
}

const NO_BOX = { x: 0, y: 0, top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0 };
type Bounding = { [K in keyof typeof NO_BOX]: Signal<number> } & { update: () => void };

/** Where the element is in the window, through scrolling and resizing. */
export function useElementBounding(target: ElementTarget): Bounding {
  const box = signal(NO_BOX);
  const update = () => {
    const element = untracked(() => unrefElement(target));
    if (!element) return box.set(NO_BOX);
    const { x, y, top, right, bottom, left, width, height } = element.getBoundingClientRect();
    box.set({ x, y, top, right, bottom, left, width, height });
  };
  useResizeObserver(target, update);
  watch(() => unrefElement(target), update);
  useMutationObserver(target, update, { attributeFilter: ['style', 'class'] });
  useEventListener('scroll', update, { capture: true, passive: true });
  useEventListener('resize', update, { passive: true });
  if (isClient && isInInjectionContext()) onMounted(update);
  const side = (name: keyof typeof NO_BOX) => computed(() => box()[name]);
  return {
    x: side('x'), y: side('y'), top: side('top'), right: side('right'), bottom: side('bottom'), left: side('left'),
    width: side('width'), height: side('height'), update,
  };
}

/** Where the pointer is within an element. */
export function useMouseInElement(target: ElementTarget) {
  const at = signal({ elementX: 0, elementY: 0, elementWidth: 0, elementHeight: 0, isOutside: true });
  const pointer = { x: 0, y: 0 };
  const update = () => {
    const element = untracked(() => unrefElement(target));
    if (!element) return;
    const { left, top, width, height } = element.getBoundingClientRect();
    const elementX = pointer.x - left;
    const elementY = pointer.y - top;
    const isOutside = width === 0 || height === 0 || elementX < 0 || elementY < 0 || elementX > width || elementY > height;
    at.set({ elementX, elementY, elementWidth: width, elementHeight: height, isOutside });
  };
  const follow = (event: MouseEvent | TouchEvent) => {
    const { clientX, clientY } = 'touches' in event ? event.touches[0] ?? { clientX: pointer.x, clientY: pointer.y } : event;
    pointer.x = clientX;
    pointer.y = clientY;
    update();
  };
  for (const name of ['mousemove', 'dragover', 'touchstart', 'touchmove'] as const) useEventListener(name, follow, { passive: true });
  useEventListener('scroll', update, { capture: true, passive: true });
  useEventListener('resize', update, { passive: true });
  if (isClient) useEventListener(() => document, 'mouseleave', () => at.update(before => ({ ...before, isOutside: true })));
  const part = <K extends keyof ReturnType<typeof at>>(name: K) => computed(() => at()[name]);
  return {
    elementX: part('elementX'), elementY: part('elementY'), elementWidth: part('elementWidth'), elementHeight: part('elementHeight'),
    isOutside: part('isOutside'),
  };
}

// ---- events ------------------------------------------------------------------------------------------------------------------

type ListenerTarget = EventTarget | ElementRef | null | undefined;

/** Listens on `window`, or on a target that may come later. */
export function useEventListener<K extends keyof WindowEventMap>(
  name: K | readonly K[], listener: (event: WindowEventMap[K]) => unknown, options?: AddEventListenerOptions | boolean): Stop;
export function useEventListener<K extends keyof (WindowEventMap & DocumentEventMap & HTMLElementEventMap)>(
  target: MaybeSignal<ListenerTarget>, name: K | readonly K[],
  listener: (event: (WindowEventMap & DocumentEventMap & HTMLElementEventMap)[K]) => unknown, options?: AddEventListenerOptions | boolean): Stop;
export function useEventListener<E extends Event = Event>(
  target: MaybeSignal<ListenerTarget>, name: string | readonly string[], listener: (event: E) => unknown,
  options?: AddEventListenerOptions | boolean): Stop;
export function useEventListener(...args: unknown[]): Stop {
  if (!isClient) return NOTHING;
  const onWindow = typeof args[0] === 'string' || Array.isArray(args[0]);
  const [target, name, listener, options] = (onWindow ? [window, ...args] : args) as
    [MaybeSignal<ListenerTarget>, string | string[], EventListener, AddEventListenerOptions | undefined];
  const names = [name].flat();
  const attach = (to: ListenerTarget): Stop => {
    const element = to instanceof ElementRef ? to.nativeElement as EventTarget : to;
    if (!element) return NOTHING;
    names.forEach(one => element.addEventListener(one, listener, options));
    return () => names.forEach(one => element.removeEventListener(one, listener, options));
  };
  if (typeof target !== 'function') return endWithOwner(attach(target));
  let detach = NOTHING;
  const stopWatching = watch(target as WatchSource<ListenerTarget>, (now) => {
    detach();
    detach = attach(now);
  }, { immediate: true });
  return endWithOwner(() => {
    stopWatching();
    detach();
    detach = NOTHING;
  });
}

/** Runs `handler` for a press anywhere but in `target` or what `ignore` names. */
export function onClickOutside(
  target: ElementTarget, handler: (event: PointerEvent) => unknown, options: { ignore?: (ElementTarget | string)[] } = {},
): Stop {
  let startedOutside = true;
  const isInside = (event: Event) => {
    const path = event.composedPath();
    const within = (element: Element | undefined) => element !== undefined && path.includes(element);
    return within(unrefElement(target)) || (options.ignore ?? []).some(one => (typeof one === 'string'
      ? [...document.querySelectorAll(one)].some(within)
      : within(unrefElement(one))));
  };
  const stops = [
    useEventListener('pointerdown', (event) => { startedOutside = !untracked(() => isInside(event)); }, { passive: true, capture: true }),
    useEventListener('click', (event) => {
      if (startedOutside && unrefElement(target) && !untracked(() => isInside(event))) handler(event as PointerEvent);
      startedOutside = true;
    }, { passive: true, capture: true }),
  ];
  return () => stops.forEach(stop => stop());
}

export const onKeyStroke = (key: string, handler: (event: KeyboardEvent) => unknown): Stop =>
  useEventListener('keydown', (event) => { if (event.key === key) handler(event); });

// ---- the window --------------------------------------------------------------------------------------------------------------

const LENGTH = /\(\s*(?:(min|max)-width\s*:|width\s*(<=?|>=?))\s*([\d.]+)(px|rem|em)\s*\)/;

/** Whether a page `width` wide matches a query about its width. `undefined` for any other query. */
function matchesWidth(query: string, width: number): boolean | undefined {
  const found = LENGTH.exec(query);
  if (!found) return undefined;
  const [, edge, operator, number, unit] = found;
  const length = Number(number) * (unit === 'px' ? 1 : 16);
  if (edge) return edge === 'min' ? width >= length : width <= length;
  if (operator!.startsWith('<')) return operator === '<' ? width < length : width <= length;
  return operator === '>' ? width > length : width >= length;
}

/** Whether the window matches a media query. What the server drew holds until the component is in the page (`useDevice`). */
export function useMediaQuery(query: string): Signal<boolean> {
  const { ssrWidth, settled } = injectApp(Viewport);
  const drawnFor = ssrWidth === undefined ? undefined : matchesWidth(query, ssrWidth) ?? false;
  if (!isClient) return signal(drawnFor ?? false).asReadonly();
  const media = window.matchMedia(query);
  const matches = signal(media.matches);
  useEventListener(() => media, 'change', () => matches.set(media.matches));
  const drawn = signal(ssrWidth === undefined || !isInInjectionContext());
  if (!drawn()) onMounted(() => drawn.set(true));
  return computed(() => (drawnFor !== undefined && !(settled() && drawn()) ? drawnFor : matches()));
}

export function usePreferredReducedMotion(): Signal<'reduce' | 'no-preference'> {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return computed(() => (reduced() ? 'reduce' : 'no-preference'));
}

export function useWindowSize(): { width: Signal<number>; height: Signal<number> } {
  const width = signal(isClient ? window.innerWidth : Infinity);
  const height = signal(isClient ? window.innerHeight : Infinity);
  useEventListener('resize', () => {
    width.set(window.innerWidth);
    height.set(window.innerHeight);
  }, { passive: true });
  return { width: width.asReadonly(), height: height.asReadonly() };
}

export function useWindowScroll(): { x: Signal<number>; y: Signal<number> } {
  const x = signal(isClient ? window.scrollX : 0);
  const y = signal(isClient ? window.scrollY : 0);
  useEventListener('scroll', () => {
    x.set(window.scrollX);
    y.set(window.scrollY);
  }, { passive: true });
  return { x: x.asReadonly(), y: y.asReadonly() };
}

export function useDocumentVisibility(): Signal<DocumentVisibilityState> {
  if (!isClient) return signal<DocumentVisibilityState>('visible').asReadonly();
  const visibility = signal(document.visibilityState);
  useEventListener(() => document, 'visibilitychange', () => visibility.set(document.visibilityState), { passive: true });
  return visibility.asReadonly();
}

// ---- time --------------------------------------------------------------------------------------------------------------------

export interface Timer {
  isPending: Signal<boolean>;
  start: () => void;
  stop: Stop;
}

/** Runs `callback` once, `delay` ms after `start` (at once unless `immediate` is false). */
export function useTimeoutFn(callback: () => unknown, delay: MaybeSignal<number>, options: { immediate?: boolean; immediateCallback?: boolean } = {}): Timer {
  const isPending = signal(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    isPending.set(false);
    clearTimeout(timer);
    timer = undefined;
  };
  const start = () => {
    if (options.immediateCallback) callback();
    clearTimeout(timer);
    isPending.set(true);
    timer = setTimeout(() => {
      isPending.set(false);
      timer = undefined;
      callback();
    }, untracked(() => toValue(delay)));
  };
  if (options.immediate !== false && isClient) start();
  endWithOwner(stop);
  return { isPending: isPending.asReadonly(), start, stop };
}

/** Runs `callback` every `interval` ms. */
export function useIntervalFn(
  callback: () => unknown, interval: MaybeSignal<number>, options: { immediate?: boolean; immediateCallback?: boolean } = {},
): { isActive: Signal<boolean>; pause: () => void; resume: () => void } {
  const isActive = signal(false);
  let timer: ReturnType<typeof setInterval> | undefined;
  const pause = () => {
    isActive.set(false);
    clearInterval(timer);
    timer = undefined;
  };
  const resume = () => {
    const every = untracked(() => toValue(interval));
    if (every <= 0) return;
    isActive.set(true);
    if (options.immediateCallback) callback();
    clearInterval(timer);
    timer = setInterval(callback, every);
  };
  if (options.immediate !== false && isClient) resume();
  if (typeof interval === 'function' && isClient) endWithOwner(watch(interval as WatchSource<number>, () => { if (untracked(isActive)) resume(); }));
  endWithOwner(pause);
  return { isActive: isActive.asReadonly(), pause, resume };
}

/** The time, brought up to date by `scheduler`. */
export function useNow(options: { scheduler: (update: () => void) => unknown }): Signal<Date> {
  const now = signal(new Date());
  options.scheduler(() => now.set(new Date()));
  return now.asReadonly();
}

/** A function that runs once its calls have stopped for `delay` ms, with the last arguments. */
export function useDebounceFn<A extends unknown[], R>(
  callback: (...args: A) => R, delay: MaybeSignal<number> = 200, options: { maxWait?: number } = {},
): (...args: A) => Promise<Awaited<R> | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let longest: ReturnType<typeof setTimeout> | undefined;
  let waiting: ((value: Awaited<R> | undefined) => void)[] = [];
  return (...args) => new Promise((resolve, reject) => {
    waiting.push(resolve);
    const run = async () => {
      clearTimeout(timer);
      clearTimeout(longest);
      timer = longest = undefined;
      const told = waiting;
      waiting = [];
      try {
        const answer = await callback(...args);
        told.forEach(tell => tell(answer));
      }
      catch (error) {
        reject(error);
      }
    };
    clearTimeout(timer);
    timer = setTimeout(run, untracked(() => toValue(delay)));
    if (options.maxWait !== undefined) longest ??= setTimeout(run, options.maxWait);
  });
}

/** A signal that goes back to its first value `delay` ms after it was written. */
export function refAutoReset<T>(first: T, delay: number): WritableSignal<T> {
  const value = signal(first);
  let timer: ReturnType<typeof setTimeout> | undefined;
  endWithOwner(() => clearTimeout(timer));
  return writableComputed({
    get: value,
    set: (next) => {
      value.set(next);
      clearTimeout(timer);
      timer = setTimeout(() => value.set(first), delay);
    },
  });
}

// ---- signals -----------------------------------------------------------------------------------------------------------------

export interface UntilOptions {
  timeout?: number;
  throwOnTimeout?: boolean;
  /** When to check. It changes nothing: a signal's watcher always runs after the signal is set. */
  flush?: 'pre' | 'post' | 'sync';
}

/** Waits for a signal: `await until(ready).toBe(true)`. */
export function until<T>(source: WatchSource<T>) {
  const matches = (test: (value: T) => boolean, options: UntilOptions = {}): Promise<T> => {
    const now = untracked(source);
    if (test(now)) return Promise.resolve(now);
    return new Promise((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const stop = runInInjectionContext(appInjector(), () => watch(source, (value) => {
        if (!test(value)) return;
        clearTimeout(timer);
        stop();
        resolve(value);
      }));
      if (options.timeout === undefined) return;
      timer = setTimeout(() => {
        stop();
        if (options.throwOnTimeout) reject(new Error('Timeout'));
        else resolve(untracked(source));
      }, options.timeout);
    });
  };
  return {
    toMatch: matches,
    toBe: (wanted: T, options?: UntilOptions) => matches(value => value === wanted, options),
    toBeTruthy: (options?: UntilOptions) => matches(Boolean, options),
    not: { toBe: (unwanted: T, options?: UntilOptions) => matches(value => value !== unwanted, options) },
  };
}

/** Runs `callback` each time `source` becomes truthy. */
export function whenever<T>(source: WatchSource<T>, callback: (value: T) => unknown, options?: { immediate?: boolean; once?: boolean }): Stop {
  const stop = watch(source, (value) => {
    if (!value) return;
    if (options?.once) queueMicrotask(() => stop());
    callback(value);
  }, { immediate: options?.immediate });
  return stop;
}

/** One state for everybody who asks while somebody uses it, made anew for the next after that. */
export function createSharedComposable<T>(make: () => T): () => T {
  let users = 0;
  let shared: { value: T } | undefined;
  return () => {
    if (!isClient) return make();
    users++;
    shared ??= { value: runInInjectionContext(appInjector(), make) };
    endWithOwner(() => {
      if (--users === 0) shared = undefined;
    });
    return shared.value;
  };
}

const BUSES = new Map<string, Set<(event: never) => unknown>>();

/** Lets parts of the page tell each other something under a name. */
export function useEventBus<E>(name: string): { on: (listener: (event: E) => unknown) => Stop; emit: (event: E) => void } {
  const listeners = BUSES.get(name) ?? new Set();
  BUSES.set(name, listeners);
  return {
    on: (listener) => {
      listeners.add(listener as never);
      return endWithOwner(() => listeners.delete(listener as never));
    },
    emit: event => [...listeners].forEach(listener => listener(event as never)),
  };
}

// ---- what the browser can do -------------------------------------------------------------------------------------------------

/** Whether the browser can do something, asked once the component is in the page so that it agrees with the server until then. */
export function useSupported(ask: () => unknown): Signal<boolean> {
  const mounted = useMounted();
  return computed(() => mounted() && Boolean(ask()));
}

/** The system's own share dialog. */
export function useShare(defaults: MaybeSignal<ShareData> = {}): { isSupported: Signal<boolean>; share: (data?: MaybeSignal<ShareData>) => Promise<void> } {
  const isSupported = useSupported(() => 'canShare' in navigator);
  return {
    isSupported,
    share: async (more = {}) => {
      if (!('share' in navigator)) return;
      const data = untracked(() => ({ ...toValue(defaults), ...toValue(more) }));
      if (!data.files || navigator.canShare({ files: data.files })) await navigator.share(data);
    },
  };
}

/** What the visitor allowed: `granted`, `denied` or not asked yet. */
export function usePermission(name: PermissionName): Signal<PermissionState | undefined> {
  const state = signal<PermissionState | undefined>(undefined);
  if (isClient && 'permissions' in navigator) {
    let status: PermissionStatus | undefined;
    const update = () => state.set(status?.state ?? 'prompt');
    const owner = endWithOwner(() => status?.removeEventListener('change', update));
    void navigator.permissions.query({ name }).then((found) => {
      status = found;
      status.addEventListener('change', update);
      update();
    }, () => { state.set('prompt'); owner(); });
  }
  return state.asReadonly();
}

/** A blob as an address, given back when it changes or the owner goes. */
export function useObjectUrl(object: MaybeSignal<Blob | MediaSource | null | undefined>): Signal<string | undefined> {
  const url = signal<string | undefined>(undefined);
  const release = () => {
    const before = untracked(url);
    if (before) URL.revokeObjectURL(before);
    url.set(undefined);
  };
  watch(() => toValue(object), (now) => {
    release();
    if (now) url.set(URL.createObjectURL(now));
  }, { immediate: true });
  endWithOwner(release);
  return url.asReadonly();
}

/** Messages between the store's open tabs. */
/** Messages between the visitor's tabs of the storefront. */
export function useBroadcastChannel<D>(options: { name: string }): {
  isSupported: Signal<boolean>; data: Signal<D | undefined>; post: (message: D) => void; close: Stop;
} {
  const data = signal<D | undefined>(undefined);
  const channel = isClient && 'BroadcastChannel' in window ? new BroadcastChannel(options.name) : undefined;
  channel?.addEventListener('message', event => data.set(event.data as D), { passive: true });
  return {
    isSupported: signal(channel !== undefined).asReadonly(), data: data.asReadonly(),
    post: message => channel?.postMessage(message), close: endWithOwner(() => channel?.close()),
  };
}

export interface UseWebNotificationOptions extends NotificationOptions {
  title?: string;
  /** Ask for the permission as soon as this is used. On by default. */
  requestPermissions?: boolean;
}

/** Notifications of the visitor's system. */
export function useWebNotification(defaults: UseWebNotificationOptions = {}) {
  const isSupported = signal(isClient && 'Notification' in window);
  const permissionGranted = signal(isSupported() && Notification.permission === 'granted');
  let notification: Notification | undefined;
  const ensurePermissions = async (): Promise<boolean | undefined> => {
    if (!isSupported()) return undefined;
    if (!untracked(permissionGranted) && Notification.permission !== 'denied') {
      permissionGranted.set(await Notification.requestPermission() === 'granted');
    }
    return untracked(permissionGranted);
  };
  const close = () => {
    notification?.close();
    notification = undefined;
  };
  const clicks = new Set<(event: Event) => unknown>();
  if (defaults.requestPermissions !== false) void ensurePermissions();
  if (isSupported()) useEventListener(() => document, 'visibilitychange', () => { if (document.visibilityState === 'visible') close(); });
  return {
    isSupported: isSupported.asReadonly(),
    permissionGranted: permissionGranted.asReadonly(),
    ensurePermissions,
    onClick: (listener: (event: Event) => unknown) => {
      clicks.add(listener);
      return { off: () => clicks.delete(listener) };
    },
    show: async (more: UseWebNotificationOptions = {}): Promise<Notification | undefined> => {
      if (!isSupported() || !untracked(permissionGranted)) return undefined;
      const { title = '', requestPermissions: _, ...options } = { ...defaults, ...more };
      notification = new Notification(title, options);
      notification.onclick = event => clicks.forEach(listener => listener(event));
      return notification;
    },
    close,
  };
}
