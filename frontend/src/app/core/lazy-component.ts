import type { Type } from '@angular/core';
import { fetchScript } from './script-file';

/** A part of the page whose script did not come. */
export interface LostPart {
  /** What the server drew of it, which stays, or else the mark of its place. */
  readonly place: ChildNode;
  /** Something else would stand in it, as a page does in its frame. */
  readonly holdsContent: boolean;
  /** Runs `callback` as its place goes from the page. */
  onGone(callback: () => void): void;
}

/** Fetches a component's script. */
export type ComponentLoader<T = unknown> = () => Promise<Type<T>>;

/** When the browser makes a part that the server drew answer the visitor, for whoever draws it to go by. */
export type GoesLive = 'visible' | 'idle';

export interface LazyComponentOptions {
  loader: ComponentLoader;
  /** With the page, unless it says otherwise. */
  goesLive?: GoesLive;
}

const OPTIONS = new WeakMap<object, LazyComponentOptions>();
const LOADED = new WeakMap<object, Type<unknown>>();

/** A component whose script is fetched when it is first drawn (`[uiDynamic]`). It stands wherever a component is named. */
export function asyncComponent(loader: ComponentLoader | LazyComponentOptions, options: Omit<LazyComponentOptions, 'loader'> = {}): Type<unknown> {
  const all = typeof loader === 'function' ? { ...options, loader } : loader;
  const marker = class LazyComponent {};
  OPTIONS.set(marker, all);
  return marker;
}

export const lazyOptionsOf = (component: Type<unknown>): LazyComponentOptions | undefined => OPTIONS.get(component);

/** The component behind a lazy one, if its script is there already. */
export const loadedComponent = (component: Type<unknown>): Type<unknown> | undefined => (OPTIONS.has(component) ? LOADED.get(component) : component);

export async function loadComponent(component: Type<unknown>): Promise<Type<unknown>> {
  const options = OPTIONS.get(component);
  if (!options) return component;
  const known = LOADED.get(component);
  if (known) return known;
  const loaded = await fetchScript(options.loader);
  LOADED.set(component, loaded);
  return loaded;
}

/**
 * Keeps what the server drew right before `mark` when its component cannot be fetched: Angular takes away what nothing has
 * claimed once the page is stable, by calling `remove` on it. Answers what is there, and a function that takes it away.
 */
export function keepServerPart(mark: ChildNode): { part: Element; remove: () => void } | undefined {
  const part = mark.previousSibling;
  if (!(part instanceof Element) || !part.hasAttribute('data-host')) return undefined;
  part.remove = () => {};
  return { part, remove: () => Element.prototype.remove.call(part) };
}
