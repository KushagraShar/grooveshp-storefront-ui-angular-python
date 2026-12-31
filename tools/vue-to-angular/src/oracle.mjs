// Answers type questions about source positions, for `.vue` (through Volar's mappings) and `.ts` files alike.
const REF_NAMES = new Set(['Ref', 'ShallowRef', 'ComputedRef', 'WritableComputedRef', 'BaseComputedRef', 'ModelRef', 'CustomRef', 'GlobalRef', '_RefSymbol', 'RefBase'])

export function createOracle(tools, typed) {
  const { ts } = tools
  const { program, checker, generatedOffsets } = typed

  const deepest = (sourceFile, position) => {
    let found
    const visit = (node) => {
      if (position < node.getStart(sourceFile) || position >= node.end) return
      found = node
      ts.forEachChild(node, visit)
    }
    ts.forEachChild(sourceFile, visit)
    return found
  }

  /** The TypeScript nodes that stand for the source range [start, end). */
  function nodesOf(file, start, end) {
    const sourceFile = program.getSourceFile(file)
    if (!sourceFile) return []
    const isVue = file.endsWith('.vue')
    const ends = isVue ? generatedOffsets(file, end - 1).map(at => at + 1) : [end]
    const nodes = []
    for (const at of ends) {
      let node = deepest(sourceFile, at - 1)
      while (node && node.end < at) node = node.parent
      if (!node || node.end !== at) continue
      const text = textOf(file, start, end)
      let best = node
      while (node && node.end === at) {
        const own = node.getText(sourceFile)
        if (own === text || own.replaceAll('__VLS_ctx.', '') === text) { best = node; break }
        node = node.parent
      }
      nodes.push(best)
    }
    return nodes
  }
  const texts = new Map()
  const textOf = (file, start, end) => {
    if (!texts.has(file)) texts.set(file, ts.sys.readFile(file))
    return texts.get(file).slice(start, end)
  }

  const typeAt = (file, start, end) => {
    const types = nodesOf(file, start, end).map(node => checker.getTypeAtLocation(node))
    return types.find(type => !(type.flags & ts.TypeFlags.Any)) ?? types[0]
  }

  const members = type => (type?.isUnion() ? type.types : type ? [type] : [])
  function isRef(type) {
    return members(type).some(member => REF_NAMES.has(member.symbol?.name) || REF_NAMES.has(member.aliasSymbol?.name)
      || (member.isIntersection() && member.types.some(isRef))
      || (member.getProperty?.('value') !== undefined && member.getProperties().some(p => p.name.startsWith('__@RefSymbol'))))
  }
  function isStore(type) {
    return members(type).some(member => member.getProperty?.('$id') !== undefined && member.getProperty('$patch') !== undefined)
  }
  const nullable = type => members(type).some(member => member.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined))
  const valueTypeOfRef = (type) => {
    const ref = members(type).find(member => isRef(member))
    const property = ref?.getProperty('value')
    return property && checker.getTypeOfSymbol(property)
  }
  /** Whether TypeScript knew, at this read, that a nullable value is there. */
  function narrowedToPresent(file, start, end, declared) {
    if (!declared || !nullable(declared)) return false
    const types = nodesOf(file, start, end).map((node) => {
      // What a template calls `x` is written `x.value` in the script made of it, and that is what is narrowed.
      const { parent } = node
      const read = parent && ts.isPropertyAccessExpression(parent) && parent.expression === node && parent.name.text === 'value' && isRef(checker.getTypeAtLocation(node)) ? parent : node
      return checker.getTypeAtLocation(read)
      // The list of all names a template uses, which Volar adds for unused checks, says nothing of any of them.
    }).filter(type => !isRef(type) && !(type.flags & ts.TypeFlags.Any))
    return types.length > 0 && types.every(type => !nullable(type) && !(type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never)))
  }
  const parameterCount = (type) => {
    const [signature] = members(type).flatMap(member => checker.getSignaturesOfType(member, ts.SignatureKind.Call))
    return signature?.parameters.length
  }
  return { checker, program, typeAt, nodesOf, isRef, isStore, nullable, valueTypeOfRef, narrowedToPresent, parameterCount, members }
}
