import { ApplicationRef, inject, provideEnvironmentInitializer, provideZonelessChangeDetection } from '@angular/core';
import type { Provider } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { AppCore } from '@core/app-context';
import { registerAppInjector } from '@core/injector';

/**
 * An Angular application without a page, for what of `core/` hangs on one. For specs that run in jsdom
 * (`// @vitest-environment jsdom`), where the code takes itself to be in the browser.
 */
export async function browserApp(providers: Provider[] = []) {
  const app = {
    payload: { data: {} as Record<string, unknown>, state: {}, stores: {} as Record<string, Record<string, unknown>> },
    static: { data: {} as Record<string, unknown> },
    isHydrating: false,
    runWithContext: <T>(run: () => T) => run(),
  };
  const { injector } = await createApplication({
    providers: [
      provideZonelessChangeDetection(),
      { provide: AppCore, useValue: app },
      provideEnvironmentInitializer(registerAppInjector),
      ...providers,
    ],
  });
  /** Runs the effects that wait, and what they started. */
  const settle = async () => {
    injector.get(ApplicationRef).tick();
    await new Promise((done) => setTimeout(done));
    injector.get(ApplicationRef).tick();
  };
  return { app, injector, settle, inject };
}
