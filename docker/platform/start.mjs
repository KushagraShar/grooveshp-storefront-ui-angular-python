/**
 * Starts everything for a look at the shop with the platform's real API and the data of its demo store:
 *
 *   node docker/platform/start.mjs
 *
 * The storefront's two servers and the services of `compose.yaml` (Docker must run). Ctrl+C stops the two servers;
 * the services go on until `docker compose -f docker/platform/compose.yaml down`.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../..');
const PYTHON = join(ROOT, 'backend/.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
const RENDER_SERVER = join(ROOT, 'frontend/dist/storefront/server/server.mjs');
const SHOP = 'http://demo.localhost:3000';
const HEALTH = 'http://127.0.0.1:3000/_health';

const stop = (message) => {
  console.error(message);
  process.exit(1);
};
const answers = async (address) => {
  try { return (await fetch(address, { signal: AbortSignal.timeout(20_000) })).ok; }
  catch { return false; }
};
const until = async (address, seconds) => {
  for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
    if (await answers(address)) return;
    await new Promise((done) => setTimeout(done, 1000));
  }
  stop(`No answer from ${address}`);
};

if (!existsSync(PYTHON)) stop('First install the backend: see “Start it” in README.md');
if (!existsSync(RENDER_SERVER)) stop('First build the frontend: npm ci && npm run build in frontend/');
if (await answers(HEALTH)) stop(`Something runs at ${SHOP} already`);

process.loadEnvFile(join(HERE, 'storefront.env'));
const servers = [
  spawn(process.execPath, [RENDER_SERVER], { stdio: 'inherit', env: { ...process.env, API_GATEWAY_ORIGIN: 'http://127.0.0.1:3000' } }),
  spawn(PYTHON, ['-m', 'app'], { cwd: join(ROOT, 'backend'), stdio: 'inherit' }),
];
const stopServers = () => servers.forEach((server) => server.kill());
servers.forEach((server) => server.on('exit', (code) => {
  stopServers();
  process.exit(code ?? 0);
}));
process.on('SIGINT', stopServers);
process.on('SIGTERM', stopServers);
process.on('exit', stopServers);

// The storefront first: while the platform fills the store, it asks the storefront which blocks a page may have.
await until(HEALTH, 60);

console.log('Starting the platform. The first time takes about 20 minutes: it creates and fills the store.');
const platform = spawn('docker', ['compose', '-f', join(HERE, 'compose.yaml'), 'up', '--detach'], { stdio: 'inherit' });
platform.on('error', () => stop('Docker is not installed'));
platform.on('exit', async (code) => {
  if (code !== 0) stop('The platform did not start. Is Docker running? `docker compose logs seed` says more.');
  await until('http://localhost:8000/api/v1/health', 180);
  console.log(`\nThe shop: ${SHOP}\nIts e-mails: http://localhost:8025\n`);
});
