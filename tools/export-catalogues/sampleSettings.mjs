/**
 * Reproducible sample inputs for the golden files: settings that fit an
 * exported schema descriptor (`schemaDescriptor.mjs`), settings that miss it
 * in one place, and whole documents of the store's own blocks.
 */

/** A string for each pattern the page builder's schemas have. */
const PATTERN_SAMPLES = {
  '^i-(?:fa6-solid|heroicons|lucide)-[a-z0-9]+(?:-[a-z0-9]+)*$': ['i-heroicons-truck', 'i-lucide-star', 'i-lucide-rocket', 'i-fa6-solid-user', 'i-lucide-no-such-icon'],
  '^#[0-9a-fA-F]{6}$': ['#1a202c', '#FFffff', '#0038e8', '#d6f94a'],
  '^https:\\/\\/': ['https://example.com/path?a=1', 'https://maps.example.com/'],
  '^[-a-zA-Z0-9_]+$': ['returns', 'terms-of-use'],
  '^[\\w-]{1,64}$': ['s0', 's1', 'missing'],
  '^[0-9]{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12][0-9]|3[01])$': ['2026-02-28'],
  '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$': ['23:59'],
}
const TEXTS = ['Νέα', 'A title with "quotes" & <b>markup</b>', '  ', '😀 emoji', 'home', 'products']
/** What stands where a schema wants something else. */
const MISFITS = [null, '', 'no such value', 'x'.repeat(5001), -1, 3.5, 1e9, true, [], {}, ['a', 1], { mode: 'nothing' }, { ref: { kind: 'product', id: 'seven' } }]

/** A small seeded generator (mulberry32): the same run gives the same samples. */
export function randomFrom(seed) {
  let state = seed
  const next = () => {
    state = (state + 0x6D2B79F5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
  const below = limit => Math.floor(next() * limit)
  return { below, chance: share => next() < share, pick: list => list[below(list.length)] }
}

const SAMPLE = {
  unknown: () => 'anything',
  boolean: (_, random) => random.chance(0.5),
  enum: ({ values }, random) => random.pick(values),
  literal: ({ values }, random) => random.pick(values),
  number: ({ min = 0, max = min + 40, integer }, random) => {
    const value = min + random.below(Math.max(1, Math.min(max - min, 40) + 1))
    return integer || value + 0.5 > max || random.chance(0.5) ? value : value + 0.5
  },
  string: ({ pattern, min = 0, max = 5000 }, random) => {
    const text = random.pick(pattern ? PATTERN_SAMPLES[pattern.source] : TEXTS)
    return text.padEnd(min, 'a').slice(0, max)
  },
  array: ({ of, min = 0, max = 4 }, random) => Array.from({ length: min + random.below(Math.min(max - min, 3) + 1) }, () => sampleOf(of, random)),
  record: ({ keys, of }, random) => Object.fromEntries((keys.values ?? ['one']).filter(() => random.chance(0.5)).map(key => [key, sampleOf(of, random)])),
  union: ({ options }, random) => sampleOf(random.pick(options), random),
  object: ({ shape }, random) => Object.fromEntries(Object.entries(shape)
    .filter(([, schema]) => !schema.optional || random.chance(0.6))
    .map(([name, schema]) => [name, sampleOf(schema, random)])),
}

/** Settings a descriptor accepts, but for the refinements a function holds it to. */
export const sampleOf = (schema, random) => SAMPLE[schema.type](schema, random)

/** `value` with one random place in it replaced, added or taken out. */
export function damaged(value, random) {
  if (value === null || typeof value !== 'object' || random.chance(0.15)) return random.pick(MISFITS)
  const keys = Object.keys(value)
  if (Array.isArray(value)) {
    if (!keys.length || random.chance(0.2)) return [...value, random.pick(MISFITS)]
    const index = random.below(value.length)
    return value.map((item, at) => at === index ? damaged(item, random) : item)
  }
  if (!keys.length || random.chance(0.15)) return { ...value, unknownSetting: 1 }
  const key = random.pick(keys)
  if (random.chance(0.15)) return Object.fromEntries(Object.entries(value).filter(([name]) => name !== key))
  return { ...value, [key]: damaged(value[key], random) }
}

/** A node of `definition` with children it allows, some of them unusable, as deep as `depth` allows. */
function sampleNode(definition, id, { byType, random, depth }) {
  const settings = sampleOf(definition.schema, random)
  const node = {
    type: `${definition.type}@${definition.version + (random.chance(0.02) ? 1 : 0)}`,
    settings: random.chance(0.05) ? damaged(settings, random) : settings,
  }
  if (random.chance(0.05)) node.disabled = true
  const allowed = [...definition.children.allowed, ...(random.chance(0.05) ? ['hero_banner'] : [])]
  const children = {}
  if (depth > 0) {
    for (const [slot, type] of Object.entries(definition.static)) {
      if (random.chance(0.7)) children[`${id}-${slot}`] = sampleNode(byType.get(type), `${id}-${slot}`, { byType, random, depth: depth - 1 })
    }
    for (let index = 0; allowed.length && index < 1 + random.below(4); index++) {
      children[`${id}_${index}`] = sampleNode(byType.get(random.pick(allowed)), `${id}_${index}`, { byType, random, depth: depth - 1 })
    }
  }
  const order = Object.keys(children)
  if (order.length) {
    node.blocks = children
    node.blockOrder = random.chance(0.05) ? [...order, 'gone', order[0]] : order
  }
  return node
}

/** A stored document of `count` random sections of the store's own blocks (`data`, as exported). */
export function sampleDocument(data, count, random) {
  const byType = new Map(data.blocks.map(definition => [definition.type, definition]))
  const sectionBlocks = data.blocks.filter(({ kinds }) => kinds.includes('section'))
  const sections = Object.fromEntries(Array.from({ length: count }, (_, index) =>
    [`s${index}`, sampleNode(random.pick(sectionBlocks), `s${index}`, { byType, random, depth: 4 })]))
  const settings = sampleOf(data.roots.page, random)
  return {
    ...(random.chance(0.5) && { settings: random.chance(0.2) ? damaged(settings, random) : settings }),
    sections,
    order: [...Object.keys(sections), ...(random.chance(0.1) ? ['nowhere'] : [])],
  }
}
