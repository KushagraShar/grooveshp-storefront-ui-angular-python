import { BUILDER_DOCUMENT_ROOTS, builderDocumentRootsFor } from '@shared/builder/document-roots';
import { BUILDER_ICONS } from '@shared/builder/icons';
import { blockSettingsJsonSchema } from '@shared/builder/json-schema';
import { linkPointers } from '@shared/builder/link-pointers';
import { BUILDER_DOCUMENT_KINDS, DATA_LIMITS } from '@shared/constants/builder';
import type {
  BlockCatalogue,
  BlockDefinition,
  BlockRefKind,
  BuilderDocumentKind,
  CatalogueBlock,
  CatalogueIcon,
  CatalogueTemplateRoute,
  DocumentRoot,
  UpgradeStep,
} from '@shared/types/builder';
import { routeFeatures } from '@shared/utils/gated-routes';
import { ANCHORED_GROUPS, groupAccepts, groupAnchor } from '@shared/utils/section-groups';
import { standardPageDocument } from '@shared/utils/standard-page';
import {
  ANCHOR_FIRST_PAGES,
  PAGE_ANCHORS,
  STATIC_LAYOUT_ROUTES,
  isStaticLayoutPageType,
  layoutAccepts,
  standardPageTypes,
  staticLayoutIndexed,
  staticLayoutPath,
} from '@shared/utils/static-layout-routes';
import type { AnchoredPageType } from '@shared/utils/static-layout-routes';
import { djangoFeatureName } from '@shared/utils/store-feature';
import { describeSchema } from './schema-descriptor';
import { builderFormerIcons, builderIconSets } from './builder-icons';
import { createHash } from 'node:crypto';
import { ELEMENT_TYPES } from '@shared/builder/nuxt-ui/blocks';
import { shortCatalogue } from '@tests/helpers/builder/short-catalogue';
import type { ShortCatalogue } from '@tests/helpers/builder/short-catalogue';
import { SUPPORTED_LOCALES } from '@app/i18n/locales';
import { CUSTOM_PAGE_SLUG_PATTERN, RESERVED_SEGMENTS } from '@shared/utils/custom-page-slug';
import type { SupportedLocale } from '@app/i18n/locales';
import el from '@app/builder/labels/el.json';
import en from '@app/builder/labels/en.json';

/** The editor's name of each icon, per language (`app/builder/labels/<locale>.json`, `options.icon`). */
const ICON_LABELS: Record<SupportedLocale, Readonly<Record<string, string>>> = {
  el: el.options.icon,
  en: en.options.icon,
};

/**
 * The catalogue's icons: each name with its label in every language. A name
 * without a label in one of them is refused, as a contradictory block set
 * is: Django would offer a merchant the bare name.
 */
function catalogueIcons(icons: readonly string[]): CatalogueIcon[] {
  return icons.map((name) => {
    const labels = Object.fromEntries(
      SUPPORTED_LOCALES.map((locale) => {
        const localeLabels = ICON_LABELS[locale];
        const label = Object.hasOwn(localeLabels, name) ? localeLabels[name] : undefined;
        if (!label)
          throw new Error(
            `The icon "${name}" has no ${locale} label (app/builder/labels/${locale}.json, options.icon)`,
          );
        return [locale, label];
      }),
    ) as Record<SupportedLocale, string>;
    return { name, labels };
  });
}

/**
 * One definition as the catalogue states it: the settings as JSON Schema
 * (`blockSettingsJsonSchema`), with `accepts` and every optional field only
 * when it is set.
 *
 * `accepts` is the current version alone. Django holds this one schema,
 * so it can validate nothing older; an older document is upgraded by the
 * storefront on read and by the editor on load (`upgradeNode`), and
 * always saved at the current version.
 */
function catalogueBlock(definition: BlockDefinition): CatalogueBlock {
  const schema = blockSettingsJsonSchema(definition.schema);
  const { maxDepth } = definition.children;
  return {
    type: definition.type,
    version: definition.version,
    purpose: definition.purpose,
    accepts: [definition.version],
    ...(definition.upgrade && { upgrade: structuredClone(definition.upgrade) as Record<string, UpgradeStep[]> }),
    schema,
    translatable: [...definition.translatable],
    refs: { ...definition.refs } as Record<string, BlockRefKind>,
    linkRefs: [...definition.linkRefs],
    ...(Object.keys(definition.data).length > 0 && { data: structuredClone(definition.data) }),
    limits: { ...definition.limits },
    children: { allowed: [...definition.children.allowed], ...(maxDepth === undefined ? {} : { maxDepth }) },
    ...(Object.keys(definition.static).length > 0 && { static: { ...definition.static } }),
    kinds: [...definition.kinds],
    ...(definition.groups && { groups: [...definition.groups] }),
    ...(definition.templates && { templates: [...definition.templates] }),
    ...(definition.anchorOf && { anchorOf: [...definition.anchorOf] }),
    ...(definition.feature && { feature: definition.feature }),
    ...(definition.deprecated && { deprecated: true }),
    ...(definition.presets && { presets: definition.presets.map((preset) => structuredClone(preset)) }),
  };
}

/**
 * The catalogue of `definitions`, sorted by type, with a hash of its
 * content that changes exactly when a block does. Deterministic: the same
 * definitions give the same bytes.
 *
 * `documentKinds` states what each kind of document carries at its root
 * (`builderDocumentRootsFor(design)`: the theme's with that design's
 * `contrast` rules and the `defaults` a new store of it starts with), and `templates` the page types the storefront's
 * static routes render (`STATIC_LAYOUT_ROUTES`): a layout of one is the
 * document `template:<pageType>`, any other the custom page
 * `page:<pageType>`, and a block's `templates` names these.
 * `templatesWithoutAddress` names those of them no route renders by itself
 * (`staticLayoutPath`), so no link can lead to one, `templateRoutes` states
 * each addressed template's path, required store features (Django's snake_case
 * names, `src/tenant/features.py`) and whether search engines may index it
 * (`staticLayoutIndexed`), and `templateDefaults`
 * holds the document of each that has an anchor, as the store's design
 * (`design`) has it (`standardPageTypes`), and `templatesAnchorFirst` those of
 * them that give a document without its anchor one before its sections, not
 * after them (`anchorOpensPage`). `templateAccepts` holds the only sections one
 * of them takes besides its anchor (`layoutAccepts`), of this design's. `groupAnchors`,
 * `groupDefaults` and `groupAccepts` say the same of the section groups
 * (`shared/utils/section-groups.ts`): the footer's working part, the footer of a
 * store that saved none, and the page sections it takes too. `reservedSegments`
 * are the first path segments no custom page can take (`RESERVED_SEGMENTS`)
 * and `pageSlugPattern` the shape of one that can (`CUSTOM_PAGE_SLUG_PATTERN`):
 * Django refuses a new `page:<slug>` that is not a custom page's address
 * (`isCustomPageSlug`), a template's name included. `icons` lists the
 * icons the stores use most (`BUILDER_ICONS`), each with the editor's
 * label in every language, for the Django fields that hold one of
 * them outside a block, such as a blog category's icon, and `iconSets` every
 * name an icon setting may hold (`builderIconSets`), of which `formerIcons`
 * are the ones to offer nobody (`builderFormerIcons`). All are part
 * of the hash.
 *
 * Refuses a set that contradicts itself: two blocks of one type, a block
 * with a `nodeId` setting (which `sectionProps` reserves for every child),
 * a block that names as a child or as a static part a type that is missing or cannot
 * be one, a part that has parts of its own, or more parts than `maxBlocks`
 * holds, or a preset that makes more children than `maxBlocks` holds. Django
 * refuses the same when it reads the catalogue.
 *
 * A node made from a preset holds the preset's blocks and the block's static
 * parts (`builderPresetNode`), and nothing checks that count before a save in
 * the editor or the agent gateway, so every preset of every block is held to
 * it here. A preset's child is made from its own block's default preset, so
 * checking each block's presets covers the children too.
 */
export function buildBlockCatalogue(
  definitions: readonly BlockDefinition[],
  roots: Partial<Record<BuilderDocumentKind, DocumentRoot>> = BUILDER_DOCUMENT_ROOTS,
  templates: readonly string[] = Object.keys(STATIC_LAYOUT_ROUTES),
  icons: readonly string[] = BUILDER_ICONS,
  reservedSegments: readonly string[] = RESERVED_SEGMENTS,
  pageSlugPattern: string = CUSTOM_PAGE_SLUG_PATTERN.source,
  design?: string,
): BlockCatalogue {
  const byType = new Map<string, BlockDefinition>();
  for (const definition of definitions) {
    if (byType.has(definition.type)) {
      throw new Error(`The block type "${definition.type}" is defined twice`);
    }
    byType.set(definition.type, definition);
  }
  for (const definition of definitions) {
    // `sectionProps` adds `nodeId` to the props of every list child and static part, for canvas marking.
    if ('nodeId' in definition.schema.shape) {
      throw new Error(`${definition.type} has a "nodeId" setting (reserved for sectionProps)`);
    }
    for (const child of definition.children.allowed) {
      if (!byType.get(child)?.kinds.includes('block')) {
        throw new Error(`${definition.type} allows "${child}" inside it, which is not a defined block of kind "block"`);
      }
    }
    for (const [slot, part] of Object.entries(definition.static)) {
      if (!byType.get(part)?.kinds.includes('block')) {
        throw new Error(
          `${definition.type}'s static part "${slot}" is "${part}", which is not a defined block of kind "block"`,
        );
      }
      // A part of a part could nest without end, and its id would outgrow BUILDER_NODE_ID_PATTERN.
      if (Object.keys(byType.get(part)!.static).length > 0) {
        throw new Error(`${definition.type}'s static part "${slot}" is "${part}", which has static parts of its own`);
      }
    }
    const { maxBlocks } = definition.limits;
    const parts = Object.keys(definition.static).length;
    if (maxBlocks !== undefined && parts > maxBlocks) {
      throw new Error(`${definition.type} has more static parts than its maxBlocks of ${maxBlocks}`);
    }
    for (const preset of definition.presets ?? []) {
      const made = (preset.blocks?.length ?? 0) + parts;
      if (maxBlocks !== undefined && made > maxBlocks) {
        throw new Error(
          `${definition.type}'s preset "${preset.id}" makes ${made} children with its static parts, more than its maxBlocks of ${maxBlocks}`,
        );
      }
    }
  }
  const blocks = [...byType.values()].sort((a, b) => (a.type < b.type ? -1 : 1)).map(catalogueBlock);
  const documentKinds = Object.fromEntries(
    BUILDER_DOCUMENT_KINDS.flatMap((kind) => {
      const root = roots[kind];
      return root
        ? [
            [
              kind,
              {
                schema: blockSettingsJsonSchema(root.schema),
                translatable: [...root.translatable],
                linkRefs: linkPointers(root.schema),
                ...(root.contrast && { contrast: [...root.contrast] }),
                ...(root.defaults && { defaults: root.defaults }),
                ...(root.actionShades && { actionShades: root.actionShades }),
              },
            ],
          ]
        : [];
    }),
  );
  const names = templates.toSorted();
  const templatesWithoutAddress = names.filter(
    (name) => isStaticLayoutPageType(name) && staticLayoutPath(name) === undefined,
  );
  const templateRoutes: Record<string, CatalogueTemplateRoute> = Object.fromEntries(
    names.flatMap((name) => {
      if (!isStaticLayoutPageType(name)) return [];
      const path = staticLayoutPath(name);
      if (!path) return [];
      return [
        [
          name,
          {
            path,
            features: routeFeatures(path).map(djangoFeatureName).toSorted(),
            indexed: staticLayoutIndexed(name),
          },
        ],
      ];
    }),
  );
  const byName = new Map(blocks.map((block) => [block.type, block]));
  const templateDefaults = Object.fromEntries(
    (Object.keys(PAGE_ANCHORS) as AnchoredPageType[])
      .filter((name) => names.includes(name) && blocks.some(({ anchorOf }) => anchorOf?.includes(name)))
      .toSorted()
      .map((name) => [name, standardPageDocument(standardPageTypes(name, design), byName)]),
  );
  const templatesAnchorFirst = ANCHOR_FIRST_PAGES.filter((name) => Object.hasOwn(templateDefaults, name)).toSorted();
  const templateAccepts = Object.fromEntries(
    Object.keys(templateDefaults).flatMap((name) => {
      const accepted = layoutAccepts(name)?.filter((type) => byName.has(type));
      return accepted ? [[name, accepted.toSorted()]] : [];
    }),
  );
  const groups = ANCHORED_GROUPS.filter((group) => byName.has(groupAnchor(group)));
  const groupAnchors = Object.fromEntries(groups.map((group) => [group, groupAnchor(group)]));
  const groupDefaults = Object.fromEntries(
    groups.map((group) => [group, standardPageDocument([groupAnchor(group)], byName)]),
  );
  const groupTakes = Object.fromEntries(
    groups.map((group) => [
      group,
      groupAccepts(group)
        .filter((type) => byName.has(type))
        .toSorted(),
    ]),
  );
  const dataLimits = { ...DATA_LIMITS };
  const iconList = catalogueIcons(icons);
  const reserved = reservedSegments.toSorted();
  const hash = createHash('sha256')
    .update(
      JSON.stringify({
        blocks,
        dataLimits,
        documentKinds,
        templates: names,
        templatesWithoutAddress,
        templateRoutes,
        templateDefaults,
        templatesAnchorFirst,
        templateAccepts,
        groupAnchors,
        groupDefaults,
        groupAccepts: groupTakes,
        reservedSegments: reserved,
        pageSlugPattern,
        icons: iconList,
        iconSets: builderIconSets,
        formerIcons: builderFormerIcons,
      }),
    )
    .digest('hex')
    .slice(0, 16);
  return {
    hash,
    blocks,
    dataLimits,
    documentKinds,
    templates: names,
    templatesWithoutAddress,
    templateRoutes,
    templateDefaults,
    templatesAnchorFirst,
    templateAccepts,
    groupAnchors,
    groupDefaults,
    groupAccepts: groupTakes,
    reservedSegments: reserved,
    pageSlugPattern,
    icons: iconList,
    iconSets: builderIconSets,
    formerIcons: builderFormerIcons,
  };
}

/**
 * The catalogue of `definitions` as the store whose design is `design` (its
 * tenant schema, `?schema=`) is served it: every block and page type, with its
 * design's document roots and standard documents. Without a design, the whole
 * build's. The catalogue is served in its short form (`servedCatalogue`).
 */
export function buildDesignCatalogue(definitions: readonly BlockDefinition[], design?: string): BlockCatalogue {
  return buildBlockCatalogue(
    definitions,
    builderDocumentRootsFor(design),
    undefined,
    undefined,
    undefined,
    undefined,
    design,
  );
}

/**
 * A design's catalogue as `GET /api/builder/catalogue` writes it: in its short
 * form (`shortCatalogue`), which the committed snapshots hold too, so the
 * infrastructure's promote gate reads what Django will. The types that go
 * wherever elements go are its one group, `element`.
 */
export function servedCatalogue(definitions: readonly BlockDefinition[], design?: string): ShortCatalogue {
  return shortCatalogue(buildDesignCatalogue(definitions, design), { element: ELEMENT_TYPES });
}

/**
 * What the backend keeps of a block to read a page's document with (`block_definitions.json`): what only the editor
 * and the catalogue read stays out.
 */
export function blockDefinitionData(definition: BlockDefinition) {
  const {
    type,
    version,
    kinds,
    feature,
    children,
    childList,
    childPlaces,
    itemList,
    linkRefs,
    actions,
    icons,
    data,
    upgrade,
    presets,
  } = definition;
  return {
    type,
    version,
    kinds,
    feature,
    children,
    static: definition.static,
    childList,
    childPlaces,
    itemList,
    linkRefs,
    actions,
    icons,
    data,
    upgrade,
    // What a block the editor inserts starts with.
    defaultSettings: presets?.find(({ id }) => id === 'default')?.settings,
    schema: describeSchema(definition.schema, type),
  };
}
