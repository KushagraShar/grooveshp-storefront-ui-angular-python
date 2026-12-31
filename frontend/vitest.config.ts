import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

// One time zone on every machine, so an assertion that prints a local time holds everywhere.
process.env['TZ'] = 'UTC';

/**
 * The unit tests: `shared/`, the builder's documents and blocks, the plain helpers, and what of `core/` can run without a
 * page. They run in Node; a spec that needs a document asks for jsdom in its first line.
 */
export default defineConfig({
  resolve: {
    alias: [
      { find: '@core', replacement: path('./src/app/core') },
      { find: '@shared', replacement: path('./src/app/shared') },
      { find: '@tests', replacement: path('./tests') },
      { find: '@ui', replacement: path('./src/app/ui') },
      { find: '@app', replacement: path('./src/app') },
    ],
  },
  test: {
    include: ['tests/**/*.spec.ts'],
    environment: 'node',
    testTimeout: 30_000,
    setupFiles: ['./tests/setup.ts'],
    // Every test starts from a clean slate.
    mockReset: true,
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
  },
});
