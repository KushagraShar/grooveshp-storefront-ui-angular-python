import { APP_BASE_HREF } from '@angular/common';
import { ErrorHandler, provideAppInitializer } from '@angular/core';
import type { ApplicationConfig } from '@angular/core';
import { EVENT_MANAGER_PLUGINS, provideClientHydration, withEventReplay, withNoHttpTransferCache } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter, withDisabledInitialNavigation } from '@angular/router';
import { AppErrorHandler } from '@core/error';
import { EventModifiers } from '@core/event-modifiers';
import { PageReuse, ROUTES } from '@core/routing/routes';
import { startApp } from '@core/start';

export const appConfig: ApplicationConfig = {
  providers: [
    // Instead of `<base>`, which would lead every link to a place on the page (`#reviews`) to the home page.
    { provide: APP_BASE_HREF, useValue: '/' },
    // `startApp` opens the first page, after the plugins.
    provideRouter(ROUTES, withDisabledInitialNavigation()),
    { provide: RouteReuseStrategy, useClass: PageReuse },
    { provide: ErrorHandler, useClass: AppErrorHandler },
    { provide: EVENT_MANAGER_PLUGINS, useClass: EventModifiers, multi: true },
    provideClientHydration(withEventReplay(), withNoHttpTransferCache()),
    provideAppInitializer(startApp),
  ],
};
