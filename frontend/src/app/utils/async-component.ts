import type { Type } from '@angular/core';
import { asyncComponent } from '@core/lazy-component';
import type { ComponentLoader, LazyComponentOptions } from '@core/lazy-component';

/** How to fetch the file of each component made here, by the component. */
const loaders = new WeakMap<Type<unknown>, ComponentLoader>();

/** `defineAsyncComponent`, whose file `preloadComponent` can ask for before the component is drawn. */
export function lazyComponent(
  loader: ComponentLoader,
  options: Omit<LazyComponentOptions, 'loader'> = {},
): Type<unknown> {
  const component = asyncComponent({ ...options, loader });
  loaders.set(component, loader);
  return component;
}

/**
 * Start fetching a component's file now, for a component that is drawn only
 * after something else was waited for: the two then do not wait for each
 * other. One that cannot be fetched is asked for again when it is drawn, and
 * fails there.
 */
export function preloadComponent(component: Type<unknown>): void {
  loaders
    .get(component)?.()
    .catch(() => undefined);
}
