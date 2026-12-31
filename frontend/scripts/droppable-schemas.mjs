/**
 * Lets the build leave out the generated schemas that nothing uses.
 *
 * A Zod schema is made by a function call, and a call may have side effects, so
 * the bundler has to keep every one of them: 1,700 schemas in the first script
 * of every page for the sake of the one that `utils/auth.ts` needs. Written as
 * a pure function's result, an unused schema is dropped.
 *
 * `openapi-ts.config.ts` runs this on the files it writes. Running it twice does no harm.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const file = join(process.argv[2], 'zod.gen.ts');
const source = readFileSync(file, 'utf8');
const droppable = source.replace(
  /^(export const \w+(?:: [^=\n]+)? = )(z\b[\s\S]*?);$(?=\n(?:\n|$))/gm,
  '$1/* @__PURE__ */ (() => $2)();',
);
writeFileSync(file, droppable);
