// Reads what a component declares with Vue's compiler macros: props, emits, models, slots, options, exposes.
export const MACROS = new Set(['defineProps', 'withDefaults', 'defineEmits', 'defineModel', 'defineSlots', 'defineOptions', 'defineExpose', 'definePageMeta', 'defineI18nRoute', 'defineRouteRules'])

const RUNTIME_TYPES = { String: 'string', Number: 'number', Boolean: 'boolean', Object: 'object', Array: 'unknown[]', Function: '(...args: never[]) => unknown', Date: 'Date' }

export function createMacroReader({ ts, oracle, file, sourceFile, statements, report }) {
  const K = ts.SyntaxKind
  const declared = new Map()
  for (const statement of statements) if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) declared.set(statement.name.text, statement)
  const keyOf = name => (ts.isStringLiteralLike(name) ? name.text : name.getText(sourceFile))
  const docsOf = (node) => {
    const ranges = ts.getLeadingCommentRanges(sourceFile.text, node.getFullStart()) ?? []
    return ranges.map(({ pos, end }) => sourceFile.text.slice(pos, end))
  }
  const isBooleanText = text => text.split('|').every(part => /^\s*(boolean|true|false|undefined)?\s*$/.test(part)) && /boolean|true|false/.test(text)

  /** The members a type node lists itself, or undefined when it takes some from elsewhere. */
  function literalMembers(node) {
    if (ts.isTypeLiteralNode(node)) return [...node.members]
    if (ts.isParenthesizedTypeNode(node)) return literalMembers(node.type)
    if (ts.isIntersectionTypeNode(node)) {
      const parts = node.types.map(literalMembers)
      return parts.every(Boolean) ? parts.flat() : undefined
    }
    if (ts.isTypeReferenceNode(node) && !node.typeArguments && ts.isIdentifier(node.typeName)) {
      const own = declared.get(node.typeName.text)
      if (!own || own.typeParameters) return undefined
      if (ts.isTypeAliasDeclaration(own)) return literalMembers(own.type)
      const inherited = (own.heritageClauses ?? []).flatMap(clause => clause.types)
      const parts = inherited.map(type => (ts.isIdentifier(type.expression) && !type.typeArguments && declared.has(type.expression.text)
        ? literalMembers(ts.factory.createTypeReferenceNode(type.expression.text)) : undefined))
      return inherited.length ? undefined : [...own.members, ...parts.flat()]
    }
    return undefined
  }

  /** `[{ name, optional, typeNode | typeText, boolean, default, docs }]` */
  function props(call, defaults) {
    const [typeNode] = call.typeArguments ?? []
    const [runtime] = call.arguments
    const defaultOf = name => defaults?.properties.find(property => property.name && keyOf(property.name) === name)
    if (typeNode) {
      const members = literalMembers(typeNode)
      if (members) {
        return members.filter(member => ts.isPropertySignature(member) || ts.isMethodSignature(member)).map((member) => {
          const name = keyOf(member.name)
          return {
            name, optional: Boolean(member.questionToken), typeNode: member.type, boolean: Boolean(member.type) && isBooleanText(member.type.getText(sourceFile)),
            default: defaultOf(name), docs: docsOf(member), node: member,
          }
        })
      }
      const [node] = oracle.nodesOf(file, typeNode.getStart(sourceFile), typeNode.end)
      const type = node && oracle.checker.getTypeFromTypeNode(node)
      if (!type) { report('props type could not be read'); return [] }
      return type.getProperties().filter(property => !property.name.startsWith('__')).map((property) => {
        const propertyType = oracle.checker.getTypeOfSymbol(property)
        const parts = oracle.members(propertyType).filter(member => !(member.flags & ts.TypeFlags.Undefined))
        return {
          name: property.name, optional: Boolean(property.flags & ts.SymbolFlags.Optional), indexed: { typeNode, key: property.name },
          boolean: parts.length > 0 && parts.every(part => part.flags & ts.TypeFlags.BooleanLike), default: defaultOf(property.name),
          docs: property.getDocumentationComment(oracle.checker).length ? [`/** ${ts.displayPartsToString(property.getDocumentationComment(oracle.checker)).replace(/\n/g, '\n * ')} */`] : [],
        }
      })
    }
    if (!runtime) return []
    if (ts.isArrayLiteralExpression(runtime)) return runtime.elements.map(element => ({ name: element.text, optional: true, typeText: 'unknown', docs: [] }))
    return runtime.properties.map((property) => {
      const name = keyOf(property.name)
      const options = ts.isObjectLiteralExpression(property.initializer) ? property.initializer : undefined
      const option = key => options?.properties.find(one => one.name && keyOf(one.name) === key)
      const typeValue = options ? option('type')?.initializer : property.initializer
      const required = option('required')?.initializer?.kind === K.TrueKeyword
      const { typeNode: node, typeText } = runtimeType(typeValue)
      return {
        name, optional: !required, typeNode: node, typeText, boolean: typeText === 'boolean' || (node && isBooleanText(node.getText(sourceFile))),
        default: runtimeDefault(option('default')), docs: docsOf(property),
      }
    })
  }
  function runtimeType(value) {
    if (!value) return { typeText: 'unknown' }
    if (ts.isAsExpression(value)) {
      const { type } = value
      if (ts.isTypeReferenceNode(type) && type.typeName.getText(sourceFile) === 'PropType') return { typeNode: type.typeArguments[0] }
      // `Object as () => T`: the other way to say a type.
      return { typeNode: ts.isFunctionTypeNode(type) ? type.type : type }
    }
    if (ts.isArrayLiteralExpression(value)) return { typeText: value.elements.map(element => RUNTIME_TYPES[element.getText(sourceFile)] ?? 'unknown').join(' | ') }
    return { typeText: RUNTIME_TYPES[value.getText(sourceFile)] ?? 'unknown' }
  }
  /** `default: () => []` is the factory form for objects: the default is what it returns. */
  const runtimeDefault = property => property

  /** `[{ event, types: [node], docs }]` */
  function emits(call) {
    const [typeNode] = call.typeArguments ?? []
    const [runtime] = call.arguments
    if (typeNode) {
      const members = literalMembers(typeNode) ?? (ts.isFunctionTypeNode(typeNode) ? [typeNode] : undefined)
      if (!members) { report('emits type could not be read'); return [] }
      return members.flatMap((member) => {
        if (ts.isCallSignatureDeclaration(member) || ts.isFunctionTypeNode(member)) {
          const [event, ...values] = member.parameters
          const literals = ts.isUnionTypeNode(event.type) ? event.type.types : [event.type]
          return literals.map(literal => ({ event: literal.literal.text, types: values.map(value => value.type), docs: docsOf(member) }))
        }
        const types = ts.isTupleTypeNode(member.type) ? member.type.elements.map(element => (ts.isNamedTupleMember(element) ? element.type : element)) : []
        const optional = ts.isTupleTypeNode(member.type) && member.type.elements.some(element => element.questionToken)
        return [{ event: keyOf(member.name), types, optional, docs: docsOf(member) }]
      })
    }
    if (runtime && ts.isArrayLiteralExpression(runtime)) return runtime.elements.map(element => ({ event: element.text, types: undefined, docs: [] }))
    if (runtime && ts.isObjectLiteralExpression(runtime)) {
      return runtime.properties.map((property) => {
        const validator = property.initializer ?? property
        const parameters = validator.parameters ?? []
        return { event: keyOf(property.name), types: parameters.map(parameter => parameter.type), docs: docsOf(property) }
      })
    }
    return []
  }

  function model(call) {
    const [first, second] = call.arguments
    const name = first && ts.isStringLiteralLike(first) ? first.text : 'modelValue'
    const options = first && ts.isObjectLiteralExpression(first) ? first : second
    const option = key => options?.properties.find(one => one.name && keyOf(one.name) === key)
    return {
      name, typeNode: call.typeArguments?.[0], required: option('required')?.initializer?.kind === K.TrueKeyword, default: option('default'),
      typeText: call.typeArguments ? undefined : runtimeType(option('type')?.initializer).typeText,
      hasAccessors: Boolean(option('get') || option('set')),
    }
  }
  return { props, emits, model, docsOf, keyOf }
}
