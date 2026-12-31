import { mergeApplicationConfig } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { letObserversSeeHosts } from '@core/host-visibility';
import { GIVEN_CONTEXT } from '@core/storefront-context';
import type { StorefrontContext } from '@core/storefront-context';
import { keepVoidHostsMarked } from '@core/void-hosts';
import { appConfig } from '@app/app.config';
import { Root } from '@app/root';

/** Without a page from the server the browser asks for what one starts from: the store, the visitor, the store's look. */
async function fetchContext(): Promise<StorefrontContext> {
  const query = new URLSearchParams({ path: window.location.pathname });
  const response = await fetch(`/api/_context?${query}`, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`The storefront context answered ${response.status}`);
  const { headHtml, ...context } = await response.json() as StorefrontContext & { headHtml?: string };
  document.head.insertAdjacentHTML('beforeend', headHtml ?? '');
  return context;
}

async function start(): Promise<void> {
  // Angular's own mark of a rendered page (`APP_ID` and "state").
  const isRendered = document.getElementById('ng-state') !== null;
  const given = isRendered ? undefined : await fetchContext();
  letObserversSeeHosts();
  keepVoidHostsMarked();
  await bootstrapApplication(Root, mergeApplicationConfig(appConfig, { providers: [{ provide: GIVEN_CONTEXT, useValue: given }] }));
}

start().catch((error: unknown) => console.error(error));
