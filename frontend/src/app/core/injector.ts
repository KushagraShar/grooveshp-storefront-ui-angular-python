import { EnvironmentInjector, assertInInjectionContext, inject, runInInjectionContext } from '@angular/core';
import type { ProviderToken } from '@angular/core';

/** Whether `inject()` works here. */
export function isInInjectionContext(): boolean {
  try {
    assertInInjectionContext(isInInjectionContext);
    return true;
  }
  catch {
    return false;
  }
}

/** Holds the injector of the application that is running: one per browser tab, one per request on the server. */
export interface AppInjectorHolder {
  injector?: EnvironmentInjector;
}

const browserHolder: AppInjectorHolder = {};
let currentHolder: () => AppInjectorHolder | undefined = () => browserHolder;

/** The SSR entry replaces the lookup with one bound to the request (AsyncLocalStorage), so requests never share state. */
export function setAppInjectorLookup(lookup: () => AppInjectorHolder | undefined): void {
  currentHolder = lookup;
}

/** Called once as the application starts. */
export function registerAppInjector(): void {
  const holder = currentHolder();
  if (!holder) throw new Error('The application was started outside of a request');
  holder.injector = inject(EnvironmentInjector);
}

export function appInjector(): EnvironmentInjector {
  const injector = currentHolder()?.injector;
  if (!injector) throw new Error('The application injector was asked for before the application started');
  return injector;
}

/**
 * `inject()` for application-wide services, which also works where Angular has no injection context:
 * in an event handler, or after an `await`. Only for services provided in root.
 */
export function injectApp<T>(token: ProviderToken<T>): T {
  return isInInjectionContext() ? inject(token) : appInjector().get(token);
}

/** Runs `fn` with an injection context, the caller's when there is one, else the application's. */
export function withInjectionContext<T>(fn: () => T): T {
  return isInInjectionContext() ? fn() : runInInjectionContext(appInjector(), fn);
}
