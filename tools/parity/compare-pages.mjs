/**
 * Compares the pages of the migrated storefront with those of the original, as their servers send them: status, headers,
 * document head, structured data and content.
 *
 *   node tools/parity/compare-pages.mjs <original port> <migrated port> <output folder> [--only regex] [--stores volt,webside] [--user] [--en]
 *
 * Both have to run on one `tools/mock-django`. Each page is written as an outline into `<output>/original` and
 * `<output>/migrated`; the table names those that differ, and `git diff --no-index` of the two shows how.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { request } from 'node:http';
import { outlineOf } from './page-outline.mjs';
import { ACCOUNT, DEMO_SHOPPER, PUBLIC, STORES } from './pages.mjs';

const [originalPort, migratedPort, output, ...flags] = process.argv.slice(2);
const option = name => (flags.includes(name) ? flags[flags.indexOf(name) + 1] : undefined);
const only = new RegExp(option('--only') ?? '.');
const stores = (option('--stores') ?? Object.keys(STORES).join(',')).split(',');
const SIDES = { original: Number(originalPort), migrated: Number(migratedPort) };
const HEADERS = ['content-type', 'location', 'cache-control', 'cdn-cache-control', 'cloudflare-cdn-cache-control', 'x-robots-tag', 'link', 'content-language', 'vary', 'referrer-policy', 'x-frame-options', 'x-content-type-options', 'permissions-policy', 'strict-transport-security'];

/** A plain request: `fetch` would not let the host be named. */
function get(port, host, path, { method = 'GET', cookie, body } = {}) {
  return new Promise((resolve, reject) => {
    const headers = {
      host: `${host}:${port}`, accept: 'text/html,application/json', 'accept-language': 'el-GR,el;q=0.9', 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0 Safari/537.36',
      ...(cookie && { cookie }), ...(body && { 'content-type': 'application/json', origin: `http://${host}:${port}` }),
    };
    request({ port, host: '127.0.0.1', path: encodeURI(path), method, headers, timeout: 60_000 }, (response) => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode, headers: response.headers, text: Buffer.concat(chunks).toString('utf8') }));
    }).on('error', error => reject(new Error(`port ${port}: ${error.message}`))).end(body && JSON.stringify(body));
  });
}

async function signIn(port, host) {
  const answer = await get(port, host, '/api/_allauth/app/v1/auth/login', { method: 'POST', body: DEMO_SHOPPER });
  if (answer.status !== 200) throw new Error(`Sign-in answered ${answer.status}: ${answer.text.slice(0, 200)}`);
  return (answer.headers['set-cookie'] ?? []).map(cookie => cookie.split(';')[0]).join('; ');
}

const linesOf = text => text.split('\n');
/** How many lines two texts do not share. */
function difference(a, b) {
  const counts = new Map();
  for (const line of linesOf(a)) counts.set(line, (counts.get(line) ?? 0) + 1);
  for (const line of linesOf(b)) counts.set(line, (counts.get(line) ?? 0) - 1);
  return [...counts.values()].reduce((sum, count) => sum + Math.abs(count), 0);
}

const jobs = stores.flatMap(store => [
  ...PUBLIC.map(path => ({ store, path })),
  ...(flags.includes('--en') ? PUBLIC.map(path => ({ store, path: path === '/' ? '/en' : `/en${path}` })) : []),
  ...(flags.includes('--user') ? ACCOUNT.map(path => ({ store, path, isSignedIn: true })) : []),
]).filter(({ store, path }) => only.test(`${store} ${path}`));

rmSync(output, { recursive: true, force: true });
Object.keys(SIDES).forEach(side => mkdirSync(join(output, side), { recursive: true }));
const cookies = {};
if (flags.includes('--user')) {
  for (const store of stores) for (const [side, port] of Object.entries(SIDES)) cookies[`${store} ${side}`] = await signIn(port, STORES[store]);
}

async function outline(side, { store, path, isSignedIn }) {
  const port = SIDES[side];
  const host = STORES[store];
  const answer = await get(port, host, path, { cookie: isSignedIn ? cookies[`${store} ${side}`] : undefined });
  const headers = HEADERS.filter(name => answer.headers[name]).map(name => `${name}: ${String(answer.headers[name]).replaceAll(`:${port}`, '')}`).join('\n');
  const isPage = (answer.headers['content-type'] ?? '').includes('html') && answer.text.includes('</body>');
  const page = isPage ? outlineOf(answer.text, { origin: `http://${host}:${port}` }) : { head: '', body: answer.text, data: '' };
  const file = `${store}${isSignedIn ? '-user' : ''}${path.replace(/[^\w-]+/g, '_')}.txt`;
  writeFileSync(join(output, side, file), [`status ${answer.status}`, headers, '', '# head', page.head, '', '# data', page.data, '', '# body', page.body, ''].join('\n'));
  return { status: answer.status, headers, ...page };
}

let same = 0;
const rows = [];
const queue = [...jobs.keys()];
async function work() {
  for (let index = queue.shift(); index !== undefined; index = queue.shift()) {
    const job = jobs[index];
    try {
      const [original, migrated] = await Promise.all(Object.keys(SIDES).map(side => outline(side, job)));
      const parts = ['headers', 'head', 'data', 'body'].map(part => difference(original[part], migrated[part]));
      if (original.status === migrated.status && parts.every(count => count === 0)) same++;
      else rows[index] = `${job.store}${job.isSignedIn ? ' (user)' : ''} ${job.path}`.padEnd(64) + `${original.status}/${migrated.status}`.padEnd(10) + parts.map(count => String(count).padStart(7)).join('');
    }
    catch (error) { rows[index] = `${job.store} ${job.path}  ${error.message}`; }
  }
}
await Promise.all(Array.from({ length: 3 }, work));
console.log(`${'page'.padEnd(64)}${'status'.padEnd(10)}headers   head   data   body`);
console.log(rows.filter(Boolean).join('\n'));
console.log(`${same} of ${jobs.length} pages are the same`);
