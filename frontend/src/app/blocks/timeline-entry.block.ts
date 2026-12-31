import * as z from 'zod';
import { defineBlock } from '@shared/builder/define-block';
import { builderField } from '@shared/builder/fields';
import { BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';

/** One moment of a story: a title, when it was, what happened. */
export default defineBlock({
  type: 'timeline_entry',
  purpose:
    'One moment of a story timeline: a date, a title and what happened, with an optional icon. Add one per moment.',
  version: 2,
  kinds: ['block'],
  schema: z.object({
    title: builderField.requiredText(100),
    date: builderField.text(50).optional(),
    text: builderField.text(500).optional(),
    icon: builderField.icon().optional(),
  }),
  upgrade: {
    1: [{ do: 'icon' }],
  },
  translatable: ['/title', '/date', '/text'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['title'] },
});
