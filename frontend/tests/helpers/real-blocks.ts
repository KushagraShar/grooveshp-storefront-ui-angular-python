import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { nuxtUiBlocks } from '@shared/builder/nuxt-ui/blocks';
import type { BlockDefinition } from '@shared/types/builder';

const BLOCKS = join(import.meta.dirname, '../../src/app/blocks');

const blocks = await Promise.all(
  readdirSync(BLOCKS)
    .filter((file) => file.endsWith('.block.ts'))
    .map(
      async (file) => ((await import(pathToFileURL(join(BLOCKS, file)).href)) as { default: BlockDefinition }).default,
    ),
);

/** Every block definition of the app by its type's name, and after them the blocks of the page elements. */
export const realBlocks: readonly BlockDefinition[] = [
  ...blocks.sort((a, b) => (a.type < b.type ? -1 : 1)),
  ...nuxtUiBlocks,
];
