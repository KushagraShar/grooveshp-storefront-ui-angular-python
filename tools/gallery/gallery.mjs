/**
 * The component gallery: pages of `frontend/src/testing/gallery`, each built on its own, without a server or a backend.
 *
 *   node tools/gallery/gallery.mjs build <page>          builds src/testing/gallery/<page>.ts into frontend/.gallery/<page>
 *   node tools/gallery/gallery.mjs serve <page> [port]   serves that build (default port 4300)
 *
 * A script opens a build with `openGallery(page, options)`, which needs playwright-core and a Chromium: PLAYWRIGHT_HOME
 * is a folder whose node_modules has it (default: the frontend).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const FRONTEND = fileURLToPath(new URL('../../frontend', import.meta.url));
const ICONS = fileURLToPath(new URL('../../backend/app/data/icons', import.meta.url));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };

const outputOf = page => join(FRONTEND, '.gallery', page);

/** Typechecks and builds one page alone, so that a page another person is working on cannot break it. */
export function buildGallery(page) {
  const config = join(FRONTEND, '.gallery', `tsconfig.${page}.json`);
  mkdirSync(outputOf(page), { recursive: true });
  writeFileSync(config, JSON.stringify({ extends: '../tsconfig.json', files: [`../src/testing/gallery/${page}.ts`] }));
  const args = ['build', 'gallery', `--browser=src/testing/gallery/${page}.ts`, `--ts-config=.gallery/tsconfig.${page}.json`, `--output-path=.gallery/${page}`];
  const { status } = spawnSync(process.execPath, [join(FRONTEND, 'node_modules/@angular/cli/bin/ng.js'), ...args], { cwd: FRONTEND, stdio: 'inherit' });
  return status ?? 1;
}

/** What the backend answers for icons that are not in the bundle, of the collections it has as files. */
function iconsAt({ pathname, searchParams }) {
  const file = join(ICONS, pathname.split('/').at(-1));
  if (!pathname.startsWith('/api/icons/') || !existsSync(file)) return undefined;
  const { prefix, width, height, icons, aliases = {} } = JSON.parse(readFileSync(file, 'utf8'));
  const names = (searchParams.get('icons') ?? '').split(',');
  const drawn = names.map(name => [name, icons[name] ?? icons[aliases[name]?.parent]]).filter(([, icon]) => icon);
  return JSON.stringify({ prefix, width, height, icons: Object.fromEntries(drawn) });
}

/** Serves a build; every other address is the page itself, as the application's routes are. */
export function serveGallery(page, port = 0) {
  const root = [join(outputOf(page), 'browser'), outputOf(page)].find(folder => existsSync(join(folder, 'index.html')));
  if (!root) throw new Error(`No build of "${page}": run gallery.mjs build ${page}`);
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://gallery');
    if (url.pathname.startsWith('/api/')) {
      const icons = iconsAt(url);
      response.writeHead(icons ? 200 : 404, { 'content-type': TYPES['.json'] });
      response.end(icons);
      return;
    }
    const wanted = join(root, decodeURIComponent(url.pathname));
    const file = [wanted, join(FRONTEND, 'public', wanted.slice(root.length))].find(one => extname(one) && existsSync(one)) ?? join(root, 'index.html');
    response.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
    response.end(readFileSync(file));
  });
  return new Promise(ready => server.listen(port, '127.0.0.1', () => ready({ server, url: `http://127.0.0.1:${server.address().port}` })));
}

/**
 * Opens a build in Chromium. `close()` ends the browser and the server. `problems` collects what the page logged as an
 * error or threw. `context` goes to Playwright's `newContext` (viewport, colorScheme, ...).
 */
export async function openGallery(page, { path = '/', context = {} } = {}) {
  const { chromium } = createRequire(resolve(process.env.PLAYWRIGHT_HOME ?? FRONTEND, 'package.json'))('playwright-core');
  const { server, url } = await serveGallery(page);
  const browser = await chromium.launch();
  const tab = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, ...context })).newPage();
  const problems = [];
  tab.on('console', message => message.type() === 'error' && problems.push(message.text()));
  tab.on('pageerror', error => problems.push(String(error)));
  await tab.goto(url + path);
  await tab.waitForFunction(() => document.querySelector('gallery-root')?.childElementCount);
  return { tab, url, problems, close: async () => { await browser.close(); server.close(); } };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, page, port] = process.argv.slice(2);
  if (command === 'build' && page) process.exitCode = buildGallery(page);
  else if (command === 'serve' && page) console.log(`${page}: ${(await serveGallery(page, Number(port ?? 4300))).url}`);
  else console.error('usage: gallery.mjs build|serve <page> [port]');
}
