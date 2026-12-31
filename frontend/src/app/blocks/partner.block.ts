import * as z from 'zod';
import { defineBlock } from '@shared/builder/define-block';
import { builderField } from '@shared/builder/fields';
import { BUILDER_DEFAULT_PRESET } from '@shared/constants/builder-editor';

/** One partner of a strip: a name and where it links. */
export default defineBlock({
  type: 'partner',
  purpose: 'One partner of a partner strip: its name, which links to its site when a link is set. Add one per partner.',
  version: 1,
  kinds: ['block'],
  schema: z.object({
    name: builderField.requiredText(60),
    href: builderField.link().optional(),
  }),
  // A name is what the store writes in each language (a brand in Greek letters, a person as the language spells them).
  translatable: ['/name'],
  presets: [{ id: BUILDER_DEFAULT_PRESET }],
  editor: { title: ['name'] },
});
