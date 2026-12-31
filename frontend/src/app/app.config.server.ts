import { DOCUMENT, inject, mergeApplicationConfig } from '@angular/core';
import { BEFORE_APP_SERIALIZED, provideServerRendering } from '@angular/platform-server';
import { createHead, renderSSRHead } from 'unhead/server';
import type { SSRHeadPayload, Unhead } from 'unhead/types';
import type { HeadInstance } from '@core/head';
import { HEAD } from '@core/head';
import { RequestEvent } from '@core/request';
import { markVoidHosts } from '@core/void-hosts';
import { ServerFinish } from './ui/core/server-finish';
import { appConfig } from './app.config';

/** The document's head on the server. `src/index.html` has the charset and the viewport. */
const serverHead = () => createHead({ disableDefaults: true }) as unknown as HeadInstance;

/**
 * Reads the head once the page is complete, while its components are still there: each takes what it said along when it goes.
 * The entry writes it into the document, and learns there when it failed.
 */
function readHead(): () => Promise<void> {
  const head = inject(HEAD) as unknown as Unhead<unknown, SSRHeadPayload>;
  const { share } = inject(RequestEvent);
  return async () => {
    share.head = (async () => renderSSRHead(head))();
    await share.head.catch(() => {});
  };
}

function finishPage(): () => void {
  const finish = inject(ServerFinish);
  return () => finish.run();
}

/** The style sheet reads the marks from the first paint on. */
function markHosts(): () => void {
  const document = inject(DOCUMENT);
  return () => markVoidHosts(document);
}

export const serverConfig = mergeApplicationConfig(appConfig, {
  providers: [
    provideServerRendering(),
    { provide: HEAD, useFactory: serverHead },
    { provide: BEFORE_APP_SERIALIZED, useFactory: finishPage, multi: true },
    { provide: BEFORE_APP_SERIALIZED, useFactory: markHosts, multi: true },
    { provide: BEFORE_APP_SERIALIZED, useFactory: readHead, multi: true },
  ],
});
