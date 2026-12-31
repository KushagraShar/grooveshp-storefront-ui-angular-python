import { config } from 'zod/v4';

/**
 * What `import * as z from 'zod'` gives the app (`paths` in `tsconfig.json`): Zod, told not to compile validators in the browser.
 *
 * Zod compiles them with `new Function`, and first tries whether it may, as soon as a schema is built. The content policy
 * forbids that, so every page would report a violation although Zod carries on without. The setting must be there before
 * any schema is, and only a module that every schema module imports runs that early. The server has no such policy and
 * keeps the faster validators.
 */
config({ jitless: typeof window !== 'undefined' });

export * from 'zod/v4';
