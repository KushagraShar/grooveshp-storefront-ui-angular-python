import * as z from 'zod';
import { defineBlock } from '@shared/builder/define-block';
import { builderField } from '@shared/builder/fields';
import { BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';

/** One figure of a proof row ("2.500+" over "orders"): a child of the hero banner, the page hero and the stats strip. */
export default defineBlock({
  type: 'stat',
  purpose:
    'One figure of a proof row, a large value over a short label such as 2.500+ over orders. Add one per figure to a hero banner or a stats strip.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    value: builderField.requiredText(12),
    label: builderField.requiredText(80),
  }),
  translatable: ['/value', '/label'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['label'] },
});
