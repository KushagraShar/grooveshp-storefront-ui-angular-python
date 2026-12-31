import * as z from 'zod';
import { defineBlock } from '@shared/builder/define-block';
import { builderField } from '@shared/builder/fields';
import { BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';

/** The `page_contents` element: links to the sections of the page it stands in, by their titles (`usePageContents`). */
export default defineBlock({
  type: 'page_contents',
  purpose:
    'Links to the sections of the page it stands in, made from their headings, so there is nothing to type or to keep right. Use it near the top of a long page; a page with fewer than two sections that have a heading draws nothing for it.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    title: builderField.text(100).optional(),
  }),
  translatable: ['/title'],
  presets: [{ id: BUILDER_DEFAULT_PRESET, settings: {} }],
});
