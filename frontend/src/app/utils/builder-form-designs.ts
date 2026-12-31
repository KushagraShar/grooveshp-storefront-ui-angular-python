import type { BlockDefinition, BuilderNode } from '@shared/types/builder';
import type { BuilderOverlay } from '@shared/types/builder-editor';
import quote from '@app/builder/forms/quote.json';
import visit from '@app/builder/forms/visit.json';
import type { SupportedLocale } from '@app/i18n/locales';
import { withFreshIds } from './builder-working-copy';

/**
 * A form ready to be used, in both languages, as `{ node, i18n }`: the `form`
 * under the id `form`, with its fields. It names no store and asks for nothing of
 * a special category (GDPR art. 9).
 */
interface BuilderFormDesign {
  node: BuilderNode;
  i18n: BuilderOverlay;
}

/**
 * The forms the library offers beside the empty one, by name: one file each in
 * `app/builder/forms/`, named in the editor's labels (`formDesigns.<name>`) and
 * held to the real blocks by `form-designs.spec.ts`. Imported by the editor
 * alone, as `builderEditorBlocks`.
 */
export const builderFormDesigns: ReadonlyMap<string, BuilderFormDesign> = new Map(
  Object.entries({ quote, visit } satisfies Record<string, BuilderFormDesign>),
);

/** `design` for one place of a page: every node under an id of its own, with its texts in the languages the store serves. */
export function builderFormFromDesign(
  { node, i18n }: BuilderFormDesign,
  {
    blocks,
    locales,
    newId,
  }: { blocks: ReadonlyMap<string, BlockDefinition>; locales: readonly string[]; newId: () => string },
): { id: string; node: BuilderNode; i18n: BuilderOverlay } {
  const served = Object.fromEntries(
    Object.entries(i18n).filter(([locale]) => locales.includes(locale as SupportedLocale)),
  );
  const { draft, i18n: texts } = withFreshIds(
    { draft: { sections: { form: node }, order: ['form'] }, i18n: served },
    newId,
    blocks,
  );
  const id = draft.order[0]!;
  return { id, node: draft.sections[id]!, i18n: texts };
}
