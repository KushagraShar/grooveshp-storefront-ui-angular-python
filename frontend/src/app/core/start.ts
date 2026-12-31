import { EnvironmentInjector, REQUEST, inject } from '@angular/core';
import { NavigationCancel, NavigationCancellationCode, NavigationEnd, NavigationError, NavigationSkipped, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { PLUGINS } from '@app/plugins/plugin-table';
import { runPlugins, useApp } from './app-context';
import type { App } from './app-context';
import { ColorMode } from './color-mode';
import { setupColorVariables } from './color-variables';
import { AppFailure } from './error';
import { setupHeadDefaults } from './head';
import { I18n } from './i18n';
import { watchForNewBuild } from './new-build';
import { appInjector, registerAppInjector } from './injector';
import { log } from './log';
import { isServer } from './platform';
import { AppRouter } from './routing/router';
import { setupSchemaOrg } from './schema-org';
import { Session } from './session';

/** Opens the page of the address the application starts at. Resolves when its guards are done and its script is there. */
async function openFirstPage(): Promise<void> {
  const router = appInjector().get(Router);
  const done = firstValueFrom(router.events.pipe(filter(event =>
    event instanceof NavigationEnd || event instanceof NavigationError || event instanceof NavigationSkipped
    || (event instanceof NavigationCancel && event.code !== NavigationCancellationCode.Redirect
      && event.code !== NavigationCancellationCode.SupersededByNewNavigation))));
  router.initialNavigation();
  const end = await done;
  if (end instanceof NavigationError) throw end.error;
}

/** What the runtime itself does before the plugins. */
async function setupRuntime(app: App): Promise<void> {
  const injector = appInjector();
  const router = injector.get(AppRouter);
  const failure = injector.get(AppFailure);
  const i18n = injector.get(I18n);
  injector.get(ColorMode);
  await i18n.load(i18n.locale());
  app.runWithContext(() => {
    setupHeadDefaults();
    setupSchemaOrg();
    setupColorVariables();
    injector.get(Session).start();
    watchForNewBuild(app);
  });
  router.onError(() => app.callHook('page:loading:end'));
  router.afterEach((_to, _from, failed) => {
    if (failed) void app.callHook('page:loading:end');
    // The visitor went on from the error page.
    else if (!isServer && !app.isHydrating) failure.clear();
  });
}

/**
 * Starts the application: its runtime, the plugins, the guards of the first page. Angular draws nothing before it is done.
 *
 * In the browser a start that fails draws nothing at all: the page the server rendered stays, and its links are plain links.
 */
export async function startApp(): Promise<void> {
  // The build asks the application for its routes, without any page.
  if (isServer && !inject(REQUEST, { optional: true })) return;
  registerAppInjector();
  const injector = inject(EnvironmentInjector);
  const app = useApp();
  const failure = injector.get(AppFailure);
  const fail = async (error: unknown) => {
    if (isServer) log.error({ action: 'app:start-failed', error });
    await app.callHook('app:error', error);
    if (!failure.error()) failure.show(error);
  };
  try {
    await app.runWithContext(() => setupRuntime(app));
    await runPlugins(app, PLUGINS);
  }
  catch (error) { await fail(error); }
  try { await app.runWithContext(openFirstPage); }
  catch (error) { await fail(error); }

  if (isServer) return;
  try { await app.callHook('app:beforeMount'); }
  catch (error) {
    await app.callHook('app:error', error);
    throw error;
  }
}
