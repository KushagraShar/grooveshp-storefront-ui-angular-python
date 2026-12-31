import { describe, expect, it } from 'vitest';
import { DATA_DESCRIPTORS } from '@shared/builder/data-sources';
import { BUILDER_DOCUMENT_ROOTS, themeContrastRulesFor } from '@shared/builder/document-roots';
import elements from '@shared/builder/nuxt-ui/elements.json';
import { DATA_LIMITS } from '@shared/constants/builder';
import { blockDefinitionData, servedCatalogue } from '@tests/helpers/builder-catalogue';
import { realBlocks } from '@tests/helpers/real-blocks';
import { describeSchema } from '@tests/helpers/schema-descriptor';

/**
 * The backend reads the page builder's blocks as data: what `GET /api/builder/catalogue` answers, whole and per design,
 * and the definitions it reads a document with. Both follow from the blocks of `src/app/blocks`, so they are held to
 * them here. After a change to a block, write them again and review the diff:
 *
 *   npm test -- tests/unit/app/builder/backend-catalogue.spec.ts -u
 */
const DATA = '../../../../../backend/app/data';

describe('the block catalogue of the backend', () => {
  it.each([
    ['of the whole build', undefined, 'block_catalogue.json'],
    ['of the default design', 'volt', 'block_catalogue.volt.json'],
    ['of the webside design', 'webside', 'block_catalogue.webside.json'],
  ])('is the one %s', async (_, design, file) => {
    await expect(JSON.stringify(servedCatalogue(realBlocks, design))).toMatchFileSnapshot(`${DATA}/${file}`);
  });

  it('has the definitions a document is read with', async () => {
    const definitions = {
      blocks: realBlocks.map(blockDefinitionData),
      roots: Object.fromEntries(
        Object.entries(BUILDER_DOCUMENT_ROOTS).map(([kind, root]) => [kind, describeSchema(root.schema, kind)]),
      ),
      descriptors: Object.fromEntries(
        Object.entries(DATA_DESCRIPTORS).map(([source, schema]) => [
          source,
          describeSchema(schema(DATA_LIMITS.maxQueryLimit), source),
        ]),
      ),
      // What each page element needs to show something, for the windows (`windows.py`).
      elements: Object.fromEntries(
        Object.entries(elements.elements).map(([type, element]) => {
          const { needs, field, items } = element as {
            needs?: unknown;
            field?: unknown;
            items?: Record<string, { needs?: unknown }>;
          };
          return [
            type,
            {
              needs,
              field,
              items: items && Object.fromEntries(Object.entries(items).map(([item, { needs }]) => [item, { needs }])),
            },
          ];
        }),
      ),
      contrastRules: { volt: themeContrastRulesFor('volt'), webside: themeContrastRulesFor(null) },
    };
    await expect(JSON.stringify(definitions)).toMatchFileSnapshot(`${DATA}/block_definitions.json`);
  });
});
