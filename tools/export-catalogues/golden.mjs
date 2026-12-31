/**
 * Writes what the ORIGINAL TypeScript answers for a set of inputs, so the
 * backend's tests hold the Python port to the same answers
 * (`backend/tests/content/test_golden_*.py`).
 *
 * The inputs are the original's own shared vectors (`test/fixtures/builder`),
 * reproducible samples (`sampleSettings.mjs`), bits of HTML
 * (`markdownSamples.mjs`) and whole pages (`golden/pages`). Run it again after
 * `export.mjs`, with the same argument:
 *
 *   node tools/export-catalogues/golden.mjs <path to the original project>
 *
 * It writes below `backend/tests/content/golden/`.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { MARKDOWN_SAMPLES } from './markdownSamples.mjs'
import { openOriginal } from './original.mjs'
import { damaged, randomFrom, sampleDocument, sampleOf } from './sampleSettings.mjs'

const BACKEND = resolve(dirname(fileURLToPath(import.meta.url)), '../../backend')
const GOLDEN_DIR = join(BACKEND, 'tests/content/golden')
/** The store whose pages `golden/pages` holds. */
const MARKDOWN_ORIGIN = 'https://shop.example'

const readJson = file => JSON.parse(readFileSync(file, 'utf8'))
const write = (name, value) => {
  const text = JSON.stringify(value)
  writeFileSync(join(GOLDEN_DIR, `${name}.json`), text)
  console.log(`${name}.json: ${text.length} characters`)
}
const mapValues = (record, change) => Object.fromEntries(Object.entries(record).map(([key, value]) => [key, change(value, key)]))

/** What a Zod schema says of a value: what it keeps, or its report. */
async function settingsAnswers(original, data) {
  const { builderBlocks } = await original.load('server/utils/builderCatalogue.ts')
  const { BUILDER_DOCUMENT_ROOTS } = await original.load('shared/builder/documentRoots.ts')
  const { DATA_DESCRIPTORS } = await original.load('shared/builder/dataSources.ts')
  const { DATA_LIMITS } = await original.load('shared/constants/builder.ts')
  const { prettifyError } = await original.importPackage('zod')
  const answer = (schema, value) => {
    const parsed = schema.safeParse(value)
    return parsed.success ? { value, parsed: parsed.data } : { value, error: prettifyError(parsed.error) }
  }
  const random = randomFrom(1)
  const casesOf = (schema, descriptor, samples) => Array.from({ length: samples }, (_, index) => {
    const value = sampleOf(descriptor, random)
    return answer(schema, index % 2 ? damaged(value, random) : value)
  })
  return {
    blocks: Object.fromEntries(data.blocks.map(({ type, schema }) => [type, casesOf(builderBlocks.get(type).schema, schema, 8)])),
    roots: mapValues(data.roots, (descriptor, kind) => casesOf(BUILDER_DOCUMENT_ROOTS[kind].schema, descriptor, 12)),
    descriptors: mapValues(data.descriptors, (descriptor, source) => casesOf(DATA_DESCRIPTORS[source](DATA_LIMITS.maxQueryLimit), descriptor, 16)),
  }
}

/** A record of every other id, and a list of every other query, so each policy (hide, empty, failed) is met. */
function sampleResolution(plan) {
  const records = mapValues(plan.ids, (ids, kind) => kind === 'promotion' ? 'failed' : ids.filter(id => id % 2 === 0).map(id => [id, { id, kind }]))
  const queries = [...plan.queries.keys()].map((key, index) => [key, [
    { items: [{ id: index }], total: 10 + index },
    { items: [], total: 0 },
    'failed',
  ][index % 3]])
  return { records, queries }
}

const menuNode = (type, settings, children = {}) => ({
  type,
  settings,
  ...(Object.keys(children).length > 0 && { blocks: children, blockOrder: Object.keys(children) }),
})
const menuLink = settings => menuNode('nav_link@1', settings)
/** The menus of a store, as its first versions stored them. */
const MENUS = {
  header: {
    sections: {
      bar: menuNode('header_menu@1', {}, {
        products: menuLink({ label: 'Προϊόντα', route: '/products' }),
        about: menuLink({ label: 'Σχετικά', icon: 'i-heroicons-information-circle', page: 'summer-sale' }),
        gone: menuLink({ label: 'Παλιά', page: 'gone' }),
        blank: menuLink({ label: '\u200b', route: '/products' }),
        record: menuNode('nav_link@2', { label: 'Προϊόν', to: { ref: { kind: 'product', id: 4 } } }),
        blog: menuLink({ label: 'Blog', href: 'https://blog.example.com' }),
      }),
      mobile: menuNode('mobile_menu@1', {}, { home: menuLink({ label: 'Αρχική', route: '/' }) }),
    },
    order: ['bar', 'mobile'],
  },
  footer: {
    sections: {
      text: menuNode('rich_text@1', { html: '<p>Around the footer</p>' }),
      footer: menuNode('footer_menu@1', {}, {
        empty: menuNode('footer_column@1', { label: 'Κενή' }, { gone: menuLink({ label: 'Παλιά', page: 'gone' }) }),
        company: menuNode('footer_column@1', { label: 'Εταιρεία' }, {
          terms: menuLink({ label: 'Όροι', contentPage: 'terms' }),
          returns: menuLink({ label: 'Επιστροφές', contentPage: 'returns', icon: 'i-heroicons-lock-closed' }),
        }),
        details: menuNode('footer_column@1', { label: 'Στοιχεία', showsMerchantIdentity: true }, { contact: menuLink({ label: 'Επικοινωνία', route: '/contact' }) }),
      }),
    },
    order: ['text', 'footer'],
  },
}

const FEATURES_OFF = [[], ['blog'], ['catalogue'], ['favourites', 'reviews', 'loyalty']]

/** Each step of a document from the store's database to the props its sections draw. */
async function documentAnswers(original, data) {
  const load = async (module, ...names) => {
    const loaded = await original.load(module)
    return names.map(name => loaded[name])
  }
  const { builderBlocks: registry } = await original.load('server/utils/builderCatalogue.ts')
  const [parseDocument] = await load('shared/builder/document.ts', 'parseDocument')
  const [resolveIcons] = await load('server/utils/builderIcons.ts', 'resolveIcons')
  const [actionAvailable, pageTakesAction, withoutRefusedActions] = await load('shared/builder/actions.ts', 'actionAvailable', 'pageTakesAction', 'withoutRefusedActions')
  const [dataSites, planData, applyData] = await load('shared/builder/data.ts', 'dataSites', 'planData', 'applyData')
  const [collectLinkRefs, resolveLinks] = await load('shared/builder/links.ts', 'collectLinkRefs', 'resolveLinks')
  const [openableWindows, withoutLostWindows] = await load('shared/builder/windows.ts', 'openableWindows', 'withoutLostWindows')
  const [withPlacedTrail] = await load('shared/builder/trail.ts', 'withPlacedTrail')
  const [navigationItems] = await load('shared/builder/navigation.ts', 'navigationItems')
  const [sectionProps] = await load('shared/builder/props.ts', 'sectionProps')
  const [slugKinds] = await load('shared/constants/builder.ts', 'LINK_SLUG_KINDS')

  const steps = (raw, kind, off, name) => {
    const skips = []
    const featureOn = feature => !off.includes(feature)
    const parsed = parseDocument(raw, kind, registry, { featureOn, onSkip: skip => skips.push(skip) })
    const { document: drawn, drawings } = resolveIcons(parsed, registry)
    const offered = withoutRefusedActions(drawn, registry, action => actionAvailable(action, featureOn) && pageTakesAction(name, action))
    const sites = dataSites(offered, registry)
    const plan = planData(sites)
    const answers = sampleResolution(plan)
    const resolution = {
      records: mapValues(answers.records, entries => entries === 'failed' ? entries : new Map(entries)),
      queries: new Map(answers.queries),
    }
    const applied = applyData(offered, registry, resolution)
    const kept = applyData(offered, registry, resolution, { keepHidden: true })
    const refs = collectLinkRefs(applied.document, registry)
    const targets = {
      slugs: Object.fromEntries(slugKinds.map(slugKind => [slugKind, refs.filter(({ kind, id }) => kind === slugKind && id % 3 !== 0).map(({ id }) => [id, `slug-${id}`])])),
      pages: ['home', 'terms', 'summer-sale'],
      contentPages: ['returns'],
      blocked: off.includes('blog') ? ['/blog'] : [],
    }
    const linked = resolveLinks(applied.document, {
      slugs: mapValues(targets.slugs, entries => new Map(entries)),
      published: { pages: new Set(targets.pages), contentPages: new Set(targets.contentPages) },
      blocked: new Set(targets.blocked),
    }, registry)
    const final = withoutLostWindows(linked, registry)
    return {
      raw, kind, off, name, parsed, skips, drawn, drawings, offered,
      sites,
      plan: { ids: mapValues(plan.ids, ids => [...ids]), queries: [...plan.queries.values()] },
      resolution: answers,
      applied, kept, refs, targets, linked,
      windows: [...openableWindows(linked)],
      final,
      trailed: withPlacedTrail(final),
      navigation: navigationItems(final, registry),
      props: Object.fromEntries(final.order.map(id => [id, sectionProps(final.sections[id], id, registry)])),
    }
  }
  const random = randomFrom(2)
  const seed = readJson(join(original.root, 'test/fixtures/builder/seeds/home.json'))
  return [
    steps(seed.document, 'template', [], 'home'),
    ...Object.entries(MENUS).map(([name, document]) => steps(document, 'group', [], name)),
    ...[null, 'text', { sections: [] }, { sections: {}, order: [1] }].map(raw => steps(raw, 'page', [], 'broken')),
    ...Array.from({ length: 48 }, (_, index) => steps(sampleDocument(data, 3, random), index % 5 ? 'page' : 'theme', FEATURES_OFF[index % 4], index % 7 ? 'summer-sale' : 'checkout')),
  ]
}

/** Settings that do and do not show something, by the element that holds them. */
const ELEMENT_SETTINGS = {
  modal: [{ title: 'Μεγέθη' }, { title: 'Μεγέθη', description: 'S έως XL' }, { title: ' ' }],
  slideover: [{ title: 'Υλικά' }],
  card: [{}, { title: 'Κάρτα' }],
  container: [{}],
  popover: [{}],
  free_section: [{}],
  element_slot: [{}],
  tabs: [{}],
  tabs_item: [{ label: 'Υλικά', content: 'Βαμβάκι' }, { label: 'Υλικά' }],
  form: [{ purpose: 'Για να απαντήσουμε.' }],
  input: [{ label: 'Email' }, {}],
  select: [{ label: 'Ώρα' }],
  select_item: [{ label: 'Πρωί' }, {}],
  text: [{ content: '<p>S, M, L</p>' }, { content: '<p> </p>' }, {}],
  image: [{ image: { status: 'ok', value: { path: 'a.jpg' } } }, { image: { status: 'missing' } }],
  progress: [{ label: 'Πρόοδος', modelValue: 0 }, {}],
  separator: [{}],
  store_menu: [{}],
  blog_posts: [{}],
  page_trail: [{}],
  button: [
    { label: 'Αγορές' },
    { label: 'Αγορές', to: '/products' },
    { action: { kind: 'addToCart', product: 5 } },
    { action: { kind: 'addToCart', product: { status: 'missing' } } },
    { action: { kind: 'addToFavourites', product: { status: 'ok', value: { id: 5 } } } },
    { action: { kind: 'copyCode', promotion: 3 } },
  ],
}

/** Elements put together at random, windows and the buttons that open them among them. */
async function elementAnswers(original) {
  const { builderBlocks: registry } = await original.load('server/utils/builderCatalogue.ts')
  const { openableWindows, withoutLostWindows } = await original.load('shared/builder/windows.ts')
  const { withPlacedTrail } = await original.load('shared/builder/trail.ts')
  const { actionAvailable, pageTakesAction, withoutRefusedActions } = await original.load('shared/builder/actions.ts')
  const random = randomFrom(4)
  const types = Object.keys(ELEMENT_SETTINGS)
  let made = 0
  const element = (type, depth) => {
    const id = type === 'modal' || type === 'slideover' ? `w${random.below(6)}` : `n${made++}`
    const settings = type === 'button' && random.chance(0.6)
      ? { label: 'Μεγέθη', action: { kind: 'openWindow', window: `w${random.below(6)}` } }
      : random.pick(ELEMENT_SETTINGS[type])
    const held = depth > 0 && type !== 'button' ? Array.from({ length: random.below(4) }, () => element(random.pick(types), depth - 1)) : []
    if (random.chance(0.2) && (type === 'modal' || type === 'slideover')) held.push([`${id}-trigger`, { type: 'button@1', settings: { label: 'Δείτε' }, ...(random.chance(0.3) && { disabled: true }) }])
    return [id, {
      type: `${type}@1`,
      ...(random.chance(0.08) && { disabled: true }),
      settings,
      ...(held.length && { blocks: Object.fromEntries(held), blockOrder: [...new Set(held.map(([childId]) => childId))] }),
    }]
  }
  return Array.from({ length: 40 }, (_, index) => {
    const sections = Object.fromEntries(Array.from({ length: 3 }, () => element('free_section', 3)))
    const document = { sections, order: Object.keys(sections) }
    const off = [[], ['cart'], ['favourites', 'promotions'], ['catalogue']][index % 4]
    const name = index % 3 ? 'home' : 'checkout'
    return {
      document, off, name,
      windows: [...openableWindows(document)],
      kept: withoutLostWindows(document, registry),
      trailed: withPlacedTrail(document),
      offered: withoutRefusedActions(document, registry, action => actionAvailable(action, feature => !off.includes(feature)) && pageTakesAction(name, action)),
    }
  })
}

async function upgradeAnswers(original) {
  const { upgradeNode } = await original.load('shared/builder/upgrade.ts')
  const { builderBlocks } = await original.load('server/utils/builderCatalogue.ts')
  const cases = readJson(join(original.root, 'test/fixtures/builder/upgrade-cases.json'))
  // A case with a `block` of its own is of steps no block has yet, written for the runner of the original alone.
  const nodes = cases.filter(({ block }) => !block).map(({ name, id = 'node', before }) => ({ name, id, before }))
  const refused = ['hero_banner', 'hero_banner@99', 'hero_banner@0', 'text@1'].map(type => ({ name: `${type} as a hero`, id: 'node', type: 'hero_banner', before: { type, settings: {} } }))
  return [...nodes, ...refused].map(({ name, id, before, type = before.type.split('@')[0] }) => {
    try {
      return { name, id, type, before, after: upgradeNode(before, builderBlocks.get(type), id) }
    }
    catch (error) {
      return { name, id, type, before, error: { code: error.code, message: error.message } }
    }
  })
}

async function themeAnswers(original, data) {
  const { themeCss, themeColorOf } = await original.load('shared/theme/compile.ts')
  const { themeDefaultsFor } = await original.load('shared/theme/defaults.ts')
  const { contrastRatio, readableTextOn } = await original.load('shared/utils/contrast.ts')
  const published = readJson(join(original.root, 'test/fixtures/builder/theme-published.json'))
  const { cases } = readJson(join(original.root, 'test/fixtures/builder/contrast-cases.json'))
  const random = randomFrom(3)
  const colour = () => `#${random.below(0x1000000).toString(16).padStart(6, '0')}`
  /** Every colour of a theme set at random: the compiler's text colours follow from them. */
  const recoloured = value => typeof value === 'string' && value.startsWith('#')
    ? (random.chance(0.7) ? colour() : value)
    : value !== null && typeof value === 'object' ? mapValues(value, recoloured) : value
  const themes = [
    ...['volt', null].map(themeDefaultsFor),
    ...Object.values(published),
    ...Array.from({ length: 12 }, (_, index) => recoloured(index % 2 ? themeDefaultsFor('volt') : Object.values(published)[index % 3])),
    ...Array.from({ length: 6 }, () => sampleOf(data.roots.theme, random)),
  ]
  const colours = [...cases.map(({ foreground, background }) => [foreground, background]), ...Array.from({ length: 60 }, () => [colour(), colour()])]
  return {
    defaults: { volt: themeDefaultsFor('volt'), own: themeDefaultsFor(null) },
    themes: themes.map(settings => ({ settings, volt: themeCss(settings, 'volt'), own: themeCss(settings, null), color: themeColorOf(settings) })),
    contrast: colours.map(([first, second]) => ({ first, second, ratio: contrastRatio(first, second), readable: readableTextOn(first) })),
  }
}

const MESSAGES = [
  '', ' ', 'plain', 'Hello {name}', '{0} and {1}', '{ name }', '{\'literal {}\'}', '{\'@\'}', 'a@b.gr', 'info{\'@\'}shop.gr',
  '@:brand.name', '@.upper:brand.title', '@.lower:{name}', '@:{0}', '@:(brand.name)s', '@.upper:', '@:', '@.:x', '@. x', '@.upper x', 'see @: x', '@:{\'literal\'}',
  'one | two', 'one | {n} two | {count} three', 'one |', '| one', '|', 'a || b', 'a | | b', 'one | @:x | {n}',
  '{}', '{ }', '{name', 'name}', '{{name}}', '{na me}', '{name.first}', '{0a}', '{-1}', '{_x}', '{$x}', '{\'open}', '{\'\'}', '{\'a\\\'b\'}', '{\'\\u0041\'}', '{\'\\U01F600\'}', '{\'\\u00ZZ\'}', '{\'\\x\'}',
  'line\nbreak {name}\r\nnext', '<b>bold</b> {name}', 'tail {', '{ name', '\\{name}', 'ελληνικά {όνομα}', '😀 {name}', '{"double"}', '@:a.b-c_d', '@:a|b', '@:{', '@:}', 'x @:a} y', '{name}@:x{0}', '%{name}', '{a}|{b}', '{0', '@.upper:{name}|x',
]

async function textAnswers(original) {
  const { analyzeMessage } = await original.load('shared/utils/messageShape.ts')
  const { validateText } = await original.load('server/utils/textValidation.ts')
  const { default: catalogue } = await original.load('#text-catalogue')
  const { textCatalogueDocument } = await original.load('server/utils/textCatalogue.ts')
  const step = Math.floor(catalogue.entries.length / 60)
  const inputs = catalogue.entries.filter(({ locked, placeholders }, index) => index % step === 0 || (locked && index % 3 === 0) || Object.values(placeholders)[0]?.params.length > 1)
    .slice(0, 160)
    .flatMap(({ namespace, key, defaults }, index) => {
      const locale = catalogue.locales[index % catalogue.locales.length]
      const value = defaults[locale] ?? Object.values(defaults)[0]
      const schema = [undefined, 'webside', 'demo', 'constructor'][index % 4]
      const text = { namespace, key, locale, ...(schema && { schema }) }
      return [{ ...text, value }, { ...text, value: `${value} {extra}` }, { ...text, value: `${value} | more` }, { ...text, value: '{' }]
    })
  inputs.push({ namespace: 'global', key: 'no.such', locale: 'el', value: 'x' }, { namespace: 'none', key: 'no.such', locale: 'el', value: 'x', schema: 'webside' })
  return {
    messages: MESSAGES.map(source => ({ source, ...analyzeMessage(source) })),
    validations: inputs.map(input => ({ input, answer: validateText(input) })),
    documents: [undefined, 'webside', 'default', 'demo'].map((schema) => {
      const { hash, json } = textCatalogueDocument(schema)
      return { schema: schema ?? null, hash, length: json.length, entries: JSON.parse(json).entries.length }
    }),
  }
}

const HTML = [
  '', '<p></p>', '<p>&nbsp;</p>', '<p>&#32;&#x20;</p>', '<p>&amp;</p>', '<p>text</p>', '<img>', '<img src="">', '<img src="/a.png">', '<iframe src="x">inside</iframe>', '<iframe>inside</iframe>', '<iframe>inside</iframe>after',
  '<svg></svg>', '<p hidden>text</p>', '<p hidden>text</p>shown', '<div style="display:none">x</div>', '<div style="DISPLAY : none !important">x</div>', '<div style="opacity:0.0">x</div>', '<div style="opacity:.5">x</div>',
  '<div style="background:url(a;display:none)">x</div>', '<div style="/* display:none */">x</div>', '<div class="a sr-only">x</div>', '<!-- comment -->', '<![CDATA[text]]>', '<', 'a < b', '<br/>', '<object data="x"></object>', '<object src="x"></object>',
  '<p hidden/>text', '<p hidden><b>x</b></p></div>y', '<p title=">">x</p>', '&nbsp', '&#0;', '&#99999999;', '<video><source src="a.mp4"></video>', '﻿', '\u200b', '<div style=\'content:&quot;;&quot;;display:none\'>x</div>',
]
const WORDS = ['', ' ', '\u00a0', '\u200b', '→', '★', '☎', '•', '😀', '1', 'ά', '\u3164', '\u115f', '™', '©', '—', '±', '⁉', '〰', '↔', '\u0301', '⓿', '½', '🏿', '🇬🇷']

/** The small rules on a page's name, its path and its texts, over every name there is. */
async function ruleAnswers(original) {
  const layout = await original.load('shared/utils/staticLayoutRoutes.ts')
  const editor = await original.load('shared/utils/builderEditor.ts')
  const paths = await original.load('shared/utils/entityPaths.ts')
  const gated = await original.load('shared/utils/gatedRoutes.ts')
  const translations = await original.load('shared/utils/translations.ts')
  const { isCustomPageSlug, RESERVED_SEGMENTS } = await original.load('shared/utils/customPageSlug.ts')
  const { pageTakesTrail } = await original.load('shared/builder/trail.ts')
  const { privatePreviewOf, privatePreviewPath, PRIVATE_PAGES } = await original.load('shared/utils/privatePreview.ts')
  const { groupAnchor, groupAccepts } = await original.load('shared/utils/sectionGroups.ts')
  const { resolveDesign } = await original.load('shared/theme/design.ts')
  const orNull = value => value ?? null

  const names = [...Object.keys(layout.STATIC_LAYOUT_ROUTES), 'summer-sale', 'constructor', '', 'Bad Name']
  const keys = ['theme', ...['header', 'footer', 'mobile', 'other'].map(name => `group:${name}`), ...names.flatMap(name => [`page:${name}`, `template:${name}`])]
  const slugs = [...RESERVED_SEGMENTS, ...readJson(join(original.root, 'test/fixtures/builder/page-address-cases.json')).map(({ slug }) => slug), 'a_b', 'A', '', null, 5]
  const surfaces = ['/', '/builder', '/builder/', '/builderx', '/en/builder', '/builder/page:home', '/preview/abc', '/preview', '/en/preview/abc?page=x', '/?builder=1', '/products?builder', '/en?a=1&builder=1', '/products?xbuilder=1', '/_builder/template/cart', '/en/_builder/template/checkout?state=empty', '/products?builder=', '/x?builder=1#builder']
  const features = ['/', '/blog', '/blog/post/1/x', '/blogs', '/en/blog', '/products/1/a', '/search', '/account/loyalty', '/loyalty', '/gift-cards', '/cart', '/compare', '/account/favourites', '/login', '/products/category/3/x?page=2#a', '/checkout']
  const tenants = [null, { features: {} }, { features: { blog: false, catalogue: false } }, { features: { blog: true, catalogue: true, loyalty: false } }]
  return {
    layouts: names.map(name => ({
      name,
      isStatic: layout.isStaticLayoutPageType(name),
      refuses: layout.layoutRefusesActions(name),
      address: layout.isStaticLayoutPageType(name) ? orNull(layout.staticLayoutAddress(name)) : null,
  
      path: orNull(paths.pagePath(name)),
      trail: { volt: pageTakesTrail(name, 'volt'), own: pageTakesTrail(name, null) },
    })),
    keys: keys.map(key => ({
      key,
      isPage: editor.builderPageKind(key),
      path: orNull(editor.builderDocumentPath(key)),
      record: orNull(editor.builderDocumentRecord(key)),
      outlet: orNull(editor.builderDocumentOutlet(key)),
      isPrivate: editor.builderDocumentPrivate(key),
    })),
    recordRoutes: paths.RECORD_ROUTES,
    slugs: slugs.map(slug => ({ slug, isCustom: isCustomPageSlug(slug), contentPath: typeof slug === 'string' ? paths.contentPagePath(slug) : null })),
    surfaces: surfaces.map(path => ({ path, surface: editor.builderSurfaceOf(path), marker: editor.hasBuilderCanvasMarker(path), preview: orNull(privatePreviewOf(path)) })),
    previews: [...Object.keys(PRIVATE_PAGES), 'home'].map(name => ({ name, path: orNull(privatePreviewPath(name)) })),
    groups: ['header', 'footer', 'mobile'].map(name => ({ name, anchor: orNull(groupAnchor(name)), accepts: groupAccepts(name) })),
    gated: tenants.map((tenant) => {
      const blocked = gated.blockedFeaturePaths(tenant)
      return { tenant, blocked: [...blocked], paths: features.map(path => ({ path, isBlocked: gated.isFeaturePathBlocked(path, blocked) })) }
    }),
    designs: ['webside', 'demo', 'public', '', null, 'constructor'].map(schema => ({ schema, design: resolveDesign(schema) })),
    html: HTML.map(html => ({ html, visible: translations.hasVisibleContent(html) })),
    words: WORDS.map(word => ({ word, visible: translations.hasVisibleWord(word) })),
  }
}

/** What the original's Markdown converter makes of each sample and page, as it is called for a page's `.md` twin. */
async function markdownAnswers(original) {
  const { htmlToMarkdown } = await original.importNestedPackage('@nuxtjs/seo', 'nuxt-ai-ready', 'mdream')
  const options = { origin: MARKDOWN_ORIGIN, minimal: true, clean: true, tailwind: false, frontmatter: false }
  const convert = html => htmlToMarkdown(html, options)
  const pagesDir = join(GOLDEN_DIR, 'pages')
  return {
    origin: MARKDOWN_ORIGIN,
    samples: mapValues(MARKDOWN_SAMPLES, html => ({ html, markdown: convert(`<main>${html}</main>`) })),
    pages: Object.fromEntries(readdirSync(pagesDir).map(file => [file, convert(readFileSync(join(pagesDir, file), 'utf8'))])),
  }
}

const [root] = process.argv.slice(2)
if (!root) {
  console.error('Usage: node tools/export-catalogues/golden.mjs <path to the original project>')
  process.exit(1)
}
const data = readJson(join(BACKEND, 'app/data/block_definitions.json'))
const original = await openOriginal(root)
mkdirSync(GOLDEN_DIR, { recursive: true })
try {
  write('settings', await settingsAnswers(original, data))
  write('documents', await documentAnswers(original, data))
  write('elements', await elementAnswers(original))
  write('upgrades', await upgradeAnswers(original))
  write('theme', await themeAnswers(original, data))
  write('texts', await textAnswers(original))
  write('rules', await ruleAnswers(original))
  write('markdown', await markdownAnswers(original))
}
finally {
  await original.close()
}
