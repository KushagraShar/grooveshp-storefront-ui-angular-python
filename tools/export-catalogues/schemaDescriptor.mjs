/**
 * A Zod schema as plain data, for `backend/app/builder/settings_schema.py` to
 * parse with. It covers exactly the schema types the page builder uses and
 * throws on any other, so a block that starts to use a new one stops the
 * export instead of being checked less than it was.
 *
 *   { type, optional?, ...what the type is held to }
 */

/**
 * The hand-written refinements, by where they stand: a function cannot be
 * exported, so each has its twin in `settings_schema.py` (`REFINEMENTS`).
 */
const REFINEMENTS = {
  'hero_banner': 'split_subheading',
  'trust_badge': 'mark_shown',
  'button': 'one_target',
  'button/action': 'own_action_target',
}

const LIMITS = {
  max_length: check => ({ max: check.maximum }),
  min_length: check => ({ min: check.minimum }),
  less_than: check => ({ max: exactly(check) }),
  greater_than: check => ({ min: exactly(check) }),
}

function exactly(check) {
  if (!check.inclusive) throw new Error('An exclusive limit has no place in the descriptor')
  return check.value
}

function heldTo(schema, where) {
  const held = {}
  for (const { _zod: { def: check } } of schema._zod.def.checks ?? []) {
    if (check.check === 'custom') {
      const name = REFINEMENTS[where]
      if (!name) throw new Error(`${where} has a refinement with no twin in settings_schema.py`)
      held.refine = name
    }
    else if (check.format === 'regex') held.pattern = { source: check.pattern.source, flags: check.pattern.flags }
    else if (check.format === 'safeint') held.integer = true
    else if (LIMITS[check.check]) Object.assign(held, LIMITS[check.check](check))
    else throw new Error(`${where}: no descriptor for the check ${check.check} ${check.format ?? ''}`)
  }
  return held
}

const DESCRIBE = {
  string: () => ({}),
  number: () => ({}),
  boolean: () => ({}),
  enum: def => ({ values: Object.values(def.entries) }),
  literal: def => ({ values: def.values }),
  array: (def, where) => ({ of: describeSchema(def.element, `${where}/*`) }),
  union: (def, where) => ({
    ...(def.discriminator && { on: def.discriminator }),
    options: def.options.map((option, index) => describeSchema(option, `${where}/${index}`)),
  }),
  record: (def, where) => {
    if (!def.partial) throw new Error(`${where}: only a partial record has a descriptor`)
    return { keys: describeSchema(def.keyType, where), of: describeSchema(def.valueType, `${where}/*`) }
  },
  object: (def, where) => ({
    ...(def.catchall && { closed: true }),
    shape: Object.fromEntries(Object.entries(def.shape).map(([name, schema]) => [name, describeSchema(schema, `${where}/${name}`)])),
  }),
}

/** The descriptor of `schema`; `where` names it in an error and finds its refinement. */
export function describeSchema(schema, where) {
  const { def } = schema._zod
  if (def.type === 'optional') return { ...describeSchema(def.innerType, where), optional: true }
  if (!DESCRIBE[def.type]) throw new Error(`${where}: no descriptor for a schema of type ${def.type}`)
  return { type: def.type, ...DESCRIBE[def.type](def, where), ...heldTo(schema, where) }
}
