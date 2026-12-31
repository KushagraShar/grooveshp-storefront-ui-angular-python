import * as z from 'zod';
import { defineBlock } from '@shared/builder/define-block';
import { builderField } from '@shared/builder/fields';
import { BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';

/** One question and its answer. */
export default defineBlock({
  type: 'faq_item',
  purpose: 'One question and its answer inside an FAQ section. Add one per question.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    question: builderField.requiredText(200),
    answer: builderField.requiredText(2000),
  }),
  translatable: ['/question', '/answer'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['question'] },
});
