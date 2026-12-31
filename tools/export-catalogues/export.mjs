/**
 * Writes the backend's build-time data from the original Nuxt storefront.
 *
 * The page builder's blocks, the texts of the store, the icon drawings and the
 * fonts are data the original computed from its TypeScript, Vue and npm
 * packages when it was built. This script evaluates the original code and
 * writes the results, so nothing is retyped by hand.
 *
 * Run it again whenever a block, a text or a font of the original changes (the
 * original needs `pnpm install` and one `nuxt build`: the font files are read
 * from `.output`):
 *
 *   node tools/export-catalogues/export.mjs <path to the original project>
 *
 * It writes, below `backend/app/data/`:
 *
 *   block_catalogue.json, block_catalogue.volt.json, block_catalogue.webside.json
 *       the exact bytes of `GET /api/builder/catalogue`, whole and per design
 *   block_definitions.json   every block and document root as data (schemas as descriptors)
 *   text_catalogue.json      every text of the storefront, its placeholders and the view of each design
 *   lucide_icons.json        the drawings of the builder's icon set
 *   theme.json               Tailwind's palettes, font stacks and the other tables a theme is compiled with
 *   fonts/                   the self-hosted font files, `fonts.json` (the `@font-face` rules by family) and
 *                            `font-stacks.css`, which the frontend's global stylesheet imports
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { openOriginal } from './original.mjs'
import { describeSchema } from './schemaDescriptor.mjs'

const DATA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../backend/app/data')

/** Where the backend serves the font files (`backend/app/routes/documents/fonts.py`). */
const FONTS_PATH = '/_fonts/'

const FONT_FACE = /@font-face\s*\{[^}]*\}/g

const write = (name, content) => {
  const file = join(DATA_DIR, name)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
  console.log(`${name}: ${content.length} characters`)
}
const writeJson = (name, value) => write(name, JSON.stringify(value))

/** What the server reads of a block definition; what only the editor and the catalogue read stays out. */
function blockData(definition) {
  const { type, version, kinds, feature, children, childList, childPlaces, itemList, linkRefs, actions, icons, data, upgrade, presets } = definition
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
  }
}

async function exportBlocks(original) {
  const catalogue = await original.load('server/utils/builderCatalogue.ts')
  write('block_catalogue.json', catalogue.builderCatalogueDocumentFor().json)
  for (const design of ['volt', 'webside']) write(`block_catalogue.${design}.json`, catalogue.builderCatalogueDocumentFor(design).json)

  const { BUILDER_DOCUMENT_ROOTS } = await original.load('shared/builder/documentRoots.ts')
  const { DATA_LIMITS } = await original.load('shared/constants/builder.ts')
  const { DATA_DESCRIPTORS } = await original.load('shared/builder/dataSources.ts')
  const { default: { elements } } = await original.load('shared/builder/nuxt-ui/elements.json')
  const { themeContrastRulesFor } = await original.load('shared/builder/documentRoots.ts')
  writeJson('block_definitions.json', {
    blocks: [...catalogue.builderBlocks.values()].map(blockData),
    roots: Object.fromEntries(Object.entries(BUILDER_DOCUMENT_ROOTS).map(([kind, root]) => [kind, describeSchema(root.schema, kind)])),
    descriptors: Object.fromEntries(Object.entries(DATA_DESCRIPTORS).map(([source, schema]) => [source, describeSchema(schema(DATA_LIMITS.maxQueryLimit), source)])),
    // What each Nuxt UI element needs to show something, for the windows (`windows.py`).
    elements: Object.fromEntries(Object.entries(elements).map(([type, { needs, field, items }]) => [type, {
      needs,
      field,
      items: items && Object.fromEntries(Object.entries(items).map(([item, { needs }]) => [item, { needs }])),
    }])),
    contrastRules: { volt: themeContrastRulesFor('volt'), webside: themeContrastRulesFor(null) },
  })
}

async function exportTexts(original) {
  const { default: catalogue } = await original.load('#text-catalogue')
  writeJson('text_catalogue.json', catalogue)
}

async function exportIcons(original) {
  const { BUILDER_ICONS, BUILDER_ICON_SET } = await original.load('shared/builder/icons.ts')
  const requireFromOriginal = createRequire(join(original.root, 'package.json'))
  const set = JSON.parse(readFileSync(requireFromOriginal.resolve(`@iconify-json/${BUILDER_ICON_SET}/icons.json`), 'utf8'))
  writeJson('lucide_icons.json', {
    bundled: BUILDER_ICONS,
    width: set.width,
    height: set.height,
    aliases: Object.fromEntries(Object.entries(set.aliases ?? {}).map(([name, { parent }]) => [name, parent])),
    icons: Object.fromEntries(Object.entries(set.icons).map(([name, { body, width, height }]) => [name, { body, width, height }])),
  })
}

async function exportTheme(original) {
  const { CONTAINER_MAP, FONT_ALLOWLIST, FONT_FAMILY_NAMES } = await original.load('shared/theme/constants.ts')
  const { THEME_SCALE_PROFILE } = await original.load('shared/theme/scale.ts')
  const { TAILWIND_PALETTES } = await original.load('shared/theme/tailwindPalettes.ts')
  writeJson('theme.json', { containers: CONTAINER_MAP, fontStacks: FONT_ALLOWLIST, fontFamilies: FONT_FAMILY_NAMES, scaleProfile: THEME_SCALE_PROFILE, palettes: TAILWIND_PALETTES })
  return FONT_FAMILY_NAMES
}

/** The family a minified `@font-face` rule declares, unquoted and unescaped. */
const familyOf = rule => /font-family\s*:\s*([^;}]+)/.exec(rule)[1].trim().replace(/^(["'])(.*)\1$/, '$2').replace(/\\(.)/g, '$1')

/**
 * The web fonts as `@nuxt/fonts` built them: the faces every page was sent
 * inline (kept by family, `theme_head.py` sends a store its own), the files
 * they name, and the stylesheet's part, each stack with its metric-matched
 * fallback faces.
 */
function exportFonts(original, families) {
  const output = join(original.root, '.output')
  const server = readFileSync(join(output, 'server/chunks/_/nitro.mjs'), 'utf8')
  const inlined = /='((?:@font-face\{(?:[^'\\]|\\.)*?\})+)'/.exec(server)?.[1]
  if (!inlined) throw new Error('The build has no inlined font faces (`@nuxt/fonts`)')
  const names = new Set(Object.values(families))
  const files = new Set()
  const faces = inlined.match(FONT_FACE).map((rule) => {
    const family = familyOf(rule)
    if (!names.has(family)) throw new Error(`"${family}" is not a font a store can pick`)
    for (const [, file] of rule.matchAll(/\/_nuxt\/fonts\/([^)"']+)/g)) files.add(file)
    return { family, rule: rule.replaceAll('/_nuxt/fonts/', FONTS_PATH) }
  })

  rmSync(join(DATA_DIR, 'fonts'), { recursive: true, force: true })
  writeJson('fonts/fonts.json', faces)
  for (const file of files) copyFileSync(join(output, 'public/_nuxt/fonts', file), join(DATA_DIR, 'fonts', file))
  console.log(`fonts/: ${files.size} files`)

  const assets = join(output, 'public/_nuxt')
  const entry = readdirSync(assets).filter(name => name.endsWith('.css')).map(name => readFileSync(join(assets, name), 'utf8')).find(css => css.includes('--font-stack-inter:'))
  const stacks = /:root\{(?:--font-stack-[^}]*)\}/.exec(entry)[0]
  const fallbacks = entry.match(FONT_FACE).filter(rule => familyOf(rule).includes(' Fallback: '))
  write('fonts/font-stacks.css', `/* Generated by tools/export-catalogues: the font stacks a store's theme points at, with their metric-matched fallback faces. */\n${[...fallbacks, stacks].join('\n')}\n`)
}

const [root] = process.argv.slice(2)
if (!root) {
  console.error('Usage: node tools/export-catalogues/export.mjs <path to the original project>')
  process.exit(1)
}
const original = await openOriginal(root)
try {
  await exportBlocks(original)
  await exportTexts(original)
  await exportIcons(original)
  exportFonts(original, await exportTheme(original))
}
finally {
  await original.close()
}
