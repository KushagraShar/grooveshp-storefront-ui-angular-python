import * as z from 'zod';
import { defineBlock } from '@shared/builder/define-block';
import { builderField } from '@shared/builder/fields';
import { styleSetting } from '@shared/builder/nuxt-ui/style';
import { BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';

/** The `text` element: prose among other elements. The HTML is sanitised on save and again before it reaches the page, as the `rich_text` section's is. */
export default defineBlock({
  type: 'text',
  purpose:
    'Prose among other elements: headings, paragraphs, lists and links, sanitised on save. Use it for the words of a free section or a card; for a section that is prose alone, use rich_text.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    content: builderField.richText(20000).optional(),
    style: styleSetting(['root']).optional(),
  }),
  translatable: ['/content'],
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
  editor: { more: ['style'] },
});
