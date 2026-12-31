/**
 * Starts vitest from the project's folder under its real name. A Windows terminal may name the drive `d:` where the
 * file system says `D:`: vitest then loads itself twice, once under each name, and finds no suite in any file.
 */
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = realpathSync.native(join(import.meta.dirname, '..'));
const vitest = join(root, 'node_modules/vitest/vitest.mjs');

process.chdir(root);
process.argv[1] = vitest;
await import(pathToFileURL(vitest).href);
