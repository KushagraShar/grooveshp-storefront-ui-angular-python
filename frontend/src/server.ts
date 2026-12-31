import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { REQUEST, REQUEST_CONTEXT, RESPONSE_INIT } from '@angular/core';
import { renderApplication } from '@angular/platform-server';
import { API_GATEWAY } from '@core/http';
import { setAppInjectorLookup } from '@core/injector';
import type { AppInjectorHolder } from '@core/injector';
import { log } from '@core/log';
import type { RequestShare } from '@core/request';
import { GIVEN_CONTEXT } from '@core/storefront-context';
import type { StorefrontContext } from '@core/storefront-context';
import bootstrap from './main.server';

/*
 * Draws pages for FastAPI, which is the only one to ask: it looks the store and the visitor up, hands both over in a header,
 * and finishes the document (the store's theme, script nonces). See `doc/architecture.md`.
 */

const PORT = Number(process.env['SSR_PORT'] ?? 4000);
const HOST = process.env['SSR_HOST'] ?? '127.0.0.1';
const GATEWAY = { origin: process.env['API_GATEWAY_ORIGIN'] ?? 'http://127.0.0.1:3000', secret: process.env['SSR_SECRET'] ?? '' };
const CONTEXT_HEADER = 'x-storefront-context';
/** Tells the gateway that a part of the page is a fallback (`backend/app/shared/constants/degraded_render.py`). */
const DEGRADED_RENDER_HEADER = 'x-degraded-render';
/** A header holds the whole context, a signed-in visitor's session and the store's settings among it. */
const MAX_HEADERS = 256 * 1024;

const document = readFileSync(join(import.meta.dirname, 'index.server.html'), 'utf8');

/** One application runs per request, and each finds its own injector here. */
const running = new AsyncLocalStorage<AppInjectorHolder>();
setAppInjectorLookup(() => running.getStore());

function contextOf(request: IncomingMessage): StorefrontContext | undefined {
  const header = request.headers[CONTEXT_HEADER];
  if (typeof header !== 'string') return undefined;
  return JSON.parse(Buffer.from(header, 'base64url').toString('utf8')) as StorefrontContext;
}

function headersOf(request: IncomingMessage): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (name !== CONTEXT_HEADER && value !== undefined) headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  return headers;
}

/** Longer than the gateway keeps an idle connection (`http_clients.py`), which must not send a request into one just closed. */
const KEEP_ALIVE_MS = 75_000;

/** Puts what the page says about the document's head into the document. */
async function withHead(html: string, share: RequestShare): Promise<string> {
  const head = await share.head;
  if (!head) return html;
  // The texts are the store's own: a function keeps `$&` in one from meaning anything.
  return html
    .replace(/<html[^>]*>/, () => `<html${head.htmlAttrs && ` ${head.htmlAttrs}`}>`)
    .replace(/<body([^>]*)>/, (_, attributes: string) => `<body${attributes}${head.bodyAttrs && ` ${head.bodyAttrs}`}>${head.bodyTagsOpen}`)
    .replace('</head>', () => `${head.headTags}</head>`)
    .replace(/<\/body>(?![\s\S]*<\/body>)/, () => `${head.bodyTags}</body>`);
}

async function render(request: IncomingMessage, context: StorefrontContext): Promise<Response> {
  const share: RequestShare = {};
  const init: ResponseInit = { status: 200, headers: { 'content-type': 'text/html;charset=utf-8' } };
  const url = new URL(request.url ?? '/', context.origin);
  const html = await running.run({}, () => renderApplication(bootstrap, {
    document,
    url: url.href,
    allowedHosts: [url.hostname],
    platformProviders: [
      { provide: REQUEST, useValue: new Request(url, { headers: headersOf(request) }) },
      { provide: RESPONSE_INIT, useValue: init },
      { provide: REQUEST_CONTEXT, useValue: share },
      { provide: GIVEN_CONTEXT, useValue: context },
      { provide: API_GATEWAY, useValue: GATEWAY },
    ],
  }));
  if (share.redirect) {
    const headers = new Headers({ location: share.redirect.url });
    new Headers(init.headers).getSetCookie().forEach(cookie => headers.append('set-cookie', cookie));
    return new Response(null, { status: share.redirect.status, headers });
  }
  const response = new Response(await withHead(html, share), init);
  if (share.degraded) response.headers.set(DEGRADED_RENDER_HEADER, '1');
  return response;
}

async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
  if (request.url === '/_health') {
    response.writeHead(200, { 'content-type': 'text/plain' }).end('ok');
    return;
  }
  const context = contextOf(request);
  if (!context) {
    response.writeHead(400, { 'content-type': 'text/plain' }).end('The storefront draws pages for its gateway only');
    return;
  }
  const page = await render(request, context);
  response.setHeaders(page.headers);
  response.writeHead(page.status);
  response.end(await page.text());
}

const server = createServer({ maxHeaderSize: MAX_HEADERS }, (request, response) => {
  answer(request, response).catch((error: unknown) => {
    log.error({ action: 'ssr:failed', path: request.url, error });
    if (!response.headersSent) response.writeHead(500, { 'content-type': 'text/plain' });
    response.end();
  });
});
server.keepAliveTimeout = KEEP_ALIVE_MS;
server.listen(PORT, HOST, () => log.info({ action: 'ssr:listening', host: HOST, port: PORT }));

// A page under way is finished before the process goes.
process.on('SIGTERM', () => server.close(() => process.exit(0)));
