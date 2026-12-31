// Rewrites script and template expressions from Vue's reactivity to signals, editing the source in place (MagicString),
// so that comments and formatting survive. What it cannot carry over it reports through `ctx.report`.
import { LIBRARY_TYPES, LIBRARY_VALUES, VUE_ONLY } from './libraries.mjs'

/** Names of the language a component may have too. */
export const JS_GLOBALS = new Set('Error Text Image Map Set Option Comment Range Selection Notification'.split(' '))
const MUTATORS = new Set('push pop shift unshift splice sort reverse fill set add delete clear'.split(' '))
const INJECTION_CALL = /^(use[A-Z]|setup[A-Z]|watch|on[A-Z]|provide[A-Z]|inject|effect)/
const OUTPUT_NAMES = {
  click: 'clicked', change: 'changed', input: 'inputted', submit: 'submitted', reset: 'resetted', select: 'selected', close: 'closed',
  open: 'opened', focus: 'focused', blur: 'blurred', error: 'errored', load: 'loaded', cancel: 'cancelled', toggle: 'toggled',
  scroll: 'scrolled', drag: 'dragged', copy: 'copied', keydown: 'keydowned', play: 'played', pause: 'paused', ended: 'finished', invalid: 'invalidated',
}
export const outputName = (event) => {
  const name = event.replace(/[-:]([a-z\d])/g, (_, c) => c.toUpperCase())
  return OUTPUT_NAMES[name] ?? name
}

export function createRewriter({ ts, oracle, names, s, file, relFile, ctx }) {
  const K = ts.SyntaxKind
  const text = s.original

  // ---- scopes -------------------------------------------------------------------------------------------------
  const namesOfPattern = (name, into) => {
    if (ts.isIdentifier(name)) into.add(name.text)
    else for (const element of name.elements) if (!ts.isOmittedExpression(element)) namesOfPattern(element.name, into)
    return into
  }
  const declaredIn = (block) => {
    const found = new Set()
    for (const statement of block.statements ?? []) {
      if (ts.isVariableStatement(statement)) for (const d of statement.declarationList.declarations) namesOfPattern(d.name, found)
      else if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name) found.add(statement.name.text)
    }
    return found
  }
  const isLocal = (name, scopes) => scopes.some(scope => scope.has(name))

  // ---- helpers ------------------------------------------------------------------------------------------------
  const at = node => (ctx.base ?? 0) + node.getStart()
  const end = node => (ctx.base ?? 0) + node.end
  const typeOf = node => oracle.typeAt(file, at(node), end(node))
  const replace = (from, to, value) => (from === to ? s.appendLeft(from, value) : s.overwrite(from, to, value, { contentOnly: true }))

  function useValue(name) {
    if (ctx.explicitImports?.has(name)) return ctx.useImport(ctx.explicitImports.get(name), name) ?? name
    const own = names.values.get(name)
    if (own && names.isOwn(own.from)) {
      return ctx.addImport(names.importPath(own.from, relFile), own.name, name)
    }
    const component = /^[A-Z]/.test(name) && !JS_GLOBALS.has(name) && ctx.useComponentValue?.(name)
    if (component) return component
    if (VUE_ONLY.has(name)) { ctx.report(`uses ${name}`); return name }
    const library = LIBRARY_VALUES.get(name)
    if (library) return ctx.addImport(library[0], library[1])
    if (own) ctx.report(`no replacement for ${name} (${own.from.replace(/.*node_modules\//, '')})`)
    return name
  }
  function useType(name) {
    if (ctx.explicitImports?.has(name)) return ctx.useImport(ctx.explicitImports.get(name), name, true)
    const own = names.types.get(name)
    if (own && names.isOwn(own.from)) {
      return ctx.addImport(names.importPath(own.from, relFile), own.name, name, true)
    }
    const library = LIBRARY_TYPES.get(name)
    if (library && own) {
      return ctx.addImport(library[0], library[1], library[1], true)
    }
    if (own) ctx.report(`no replacement for type ${name}`)
    return name
  }

  /** What a name stands for here. A template also knows the props by their bare names. */
  const binding = (name, scopes) => {
    if (isLocal(name, scopes)) return undefined
    const own = ctx.bindings?.get(name)
    if (own || (ctx.mode !== 'template' && !ctx.isFromTemplate)) return own
    const prop = ctx.props.get(name)
    if (prop) return { kind: 'prop', field: prop.field, type: prop.type }
    return ctx.models.has(name) ? { kind: 'binding', ref: true, classMember: true, field: name } : undefined
  }
  const reach = (bound, name, value = false) => {
    const inTemplate = ctx.mode === 'template'
    ctx.noteBinding?.(bound, name, { value, inTemplate })
    if (bound.expression) return bound.expression
    // `as` and the like are words of Angular's template language.
    if (inTemplate) return bound.field ? (TEMPLATE_WORDS.has(bound.field) ? `this.${bound.field}` : bound.field) : ctx.setup && !bound.classMember ? `vm.${name}` : name
    if (bound.field) return `this.${bound.field}`
    return ctx.mode === 'class' ? `this.${name}` : name
  }
  /** Attributes a component was given beyond its props: its class apart, as `rootClass`. */
  const isAttrs = (node, scopes) => ts.isIdentifier(node) && ((ctx.mode === 'template' && node.text === '$attrs') || binding(node.text, scopes)?.kind === 'attrs')
  function attribute(node) {
    const self = ctx.mode === 'template' ? '' : 'this.'
    const name = ts.isPropertyAccessExpression(node) ? node.name.text : node.argumentExpression.text
    if (name === 'class') return `${self}rootClass()`
    return /^\w+$/.test(name) && ts.isPropertyAccessExpression(node) ? `${self}rootAttrs()?.['${name}']` : `${self}rootAttrs()?.['${name}']`
  }

  /** The end of a statement-like position: the value of the assignment is not used. */
  const valueUnused = (node) => {
    let { parent } = node
    while (parent && ts.isParenthesizedExpression(parent)) ({ parent } = parent)
    if (!parent) return true
    return ts.isExpressionStatement(parent) || (ts.isArrowFunction(parent) && parent.body === node) || ts.isForStatement(parent)
      || (ts.isBinaryExpression(parent) && parent.operatorToken.kind === K.CommaToken) || parent.kind === K.SourceFile || ts.isVoidExpression(parent)
      || (ts.isBinaryExpression(parent) && [K.AmpersandAmpersandToken, K.BarBarToken].includes(parent.operatorToken.kind) && parent.right === node && valueUnused(parent))
      || (ts.isConditionalExpression(parent) && parent.condition !== node && valueUnused(parent))
  }

  /**
   * How a node that names a reactive value is written to: `{ target end, prefix }`, or undefined for a plain value.
   * Covers `x.value`, `props.x`, `store.x`, and in templates `x` itself.
   */
  function signalAt(node, scopes) {
    if (ts.isPropertyAccessExpression(node)) {
      const object = node.expression
      if (node.name.text === 'value') {
        const type = typeOf(object)
        if (oracle.isRef(type)) return { kind: 'ref', object, declared: oracle.valueTypeOfRef(type) }
      }
      if (ts.isIdentifier(object) && binding(object.text, scopes)?.kind === 'props') {
        const prop = ctx.props.get(node.name.text)
        return { kind: 'prop', name: prop?.field ?? node.name.text, declared: prop?.type }
      }
      if (ctx.mode === 'template' && ts.isIdentifier(object) && object.text === '$props') return { kind: 'prop', name: node.name.text }
      if (!node.name.text.startsWith('$')) {
        const type = typeOf(object)
        if (oracle.isStore(type)) {
          const member = oracle.members(type).map(one => one.getProperty(node.name.text)).find(Boolean)
          const memberType = member && oracle.checker.getTypeOfSymbol(member)
          if (memberType && !oracle.checker.getSignaturesOfType(memberType, ts.SignatureKind.Call).length) return { kind: 'store', object, declared: memberType }
        }
      }
    }
    if (ts.isIdentifier(node)) {
      const bound = binding(node.text, scopes)
      if (bound?.kind === 'prop') return { kind: 'prop', name: bound.field, declared: bound.type }
      if (ctx.mode === 'template' && bound?.ref) return { kind: 'name', bound, declared: bound.type }
    }
    return undefined
  }

  /** Writes the callee part of a signal (what stands before `()`, `.set(` or `.update(`) and returns where it ends. */
  function writeSignalTarget(node, signal, scopes) {
    if (signal.kind === 'ref') {
      visit(signal.object, scopes)
      return { from: end(signal.object) }
    }
    if (signal.kind === 'store') {
      visit(signal.object, scopes)
      return { from: end(node) }
    }
    const self = ctx.mode === 'template' ? '' : 'this.'
    replace(at(node), end(node), signal.kind === 'prop' ? `${self}${signal.name}` : reach(signal.bound, node.text))
    return { from: end(node) }
  }

  function readSignal(node, signal, scopes) {
    const present = !(node.parent && ts.isNonNullExpression(node.parent)) && oracle.narrowedToPresent(file, at(node), end(node), signal.declared)
    const { from } = writeSignalTarget(node, signal, scopes)
    const optional = signal.kind === 'ref' && node.questionDotToken ? '?.()' : '()'
    replace(from, end(node), `${optional}${present ? '!' : ''}`)
  }

  function writeSignal(node, signal, operator, value, scopes) {
    if (!valueUnused(node)) ctx.report(`the value of an assignment to a signal is used: ${node.getText().slice(0, 60)}`)
    const left = ts.isBinaryExpression(node) ? node.left : node.operand
    if (signal.kind === 'prop' && !ctx.models?.has(signal.name)) ctx.report(`writes prop ${signal.name}`)
    const { from } = writeSignalTarget(left, signal, scopes)
    if (!value) {
      if (ts.isPrefixUnaryExpression(node)) s.remove(at(node), at(left))
      replace(from, end(node), `.update(n => n ${operator} 1)`)
      return
    }
    visit(value, scopes)
    // `total *= a + b` multiplies by the sum.
    const isCompound = operator && (ts.isBinaryExpression(value) || ts.isConditionalExpression(value) || ts.isArrowFunction(value) || ts.isAsExpression(value))
    replace(from, at(value), operator ? `.update(current => current ${operator} ${isCompound ? '(' : ''}` : '.set(')
    s.appendLeft(end(value), isCompound ? '))' : ')')
  }

  // ---- what makes a ref deep: a write or a mutating call below its value ------------------------------------------
  function noteMutation(target, scopes) {
    let node = target
    while (node && (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node) || ts.isNonNullExpression(node) || ts.isParenthesizedExpression(node))) {
      const signal = node !== target && signalAt(node, scopes)
      if (signal) return ctx.markDeep?.(signal, node)
      node = node.expression
    }
    if (node && node !== target && ts.isIdentifier(node)) {
      const signal = signalAt(node, scopes)
      if (signal) ctx.markDeep?.(signal, node)
    }
  }

  const hasSignalBelow = (node, scopes) => {
    let current = node.expression
    while (current) {
      if ((ts.isPropertyAccessExpression(current) || ts.isIdentifier(current)) && signalAt(current, scopes)) return true
      current = current.expression
    }
    return false
  }
  /** `order().invoice` is not narrowed by an earlier check, as `order.value.invoice` was: say what TypeScript knew. */
  function keepNarrowing(node, scopes) {
    if (node.parent && (ts.isNonNullExpression(node.parent) || (ts.isBinaryExpression(node.parent) && node.parent.left === node && node.parent.operatorToken.kind === K.EqualsToken))) return
    if (!hasSignalBelow(node, scopes)) return
    const [typed] = oracle.nodesOf(file, at(node), end(node))
    const symbol = typed && ts.isPropertyAccessExpression(typed) && oracle.checker.getSymbolAtLocation(typed.name)
    if (!symbol) return
    if (oracle.narrowedToPresent(file, at(node), end(node), oracle.checker.getTypeOfSymbol(symbol))) s.appendLeft(end(node), '!')
  }

  // ---- the walk -----------------------------------------------------------------------------------------------
  /** Returns nothing: `ts.forEachChild` would stop at a value. */
  function visit(node, scopes = []) {
    if (node) visitNode(node, scopes)
  }
  function visitNode(node, scopes) {
    switch (node.kind) {
      case K.ImportDeclaration: return
      case K.Identifier: return visitIdentifier(node, scopes)
      case K.PropertyAccessExpression: {
        const meta = metaProperty(node)
        if (meta) return replace(at(node), end(node), meta)
        if (isAttrs(node.expression, scopes)) return replace(at(node), end(node), attribute(node))
        const signal = signalAt(node, scopes)
        if (signal) return readSignal(node, signal, scopes)
        visit(node.expression, scopes)
        if (!node.questionDotToken) keepNarrowing(node, scopes)
        return
      }
      case K.ElementAccessExpression:
        if (isAttrs(node.expression, scopes) && ts.isStringLiteralLike(node.argumentExpression)) return replace(at(node), end(node), attribute(node))
        break
      case K.BinaryExpression: {
        const operator = node.operatorToken
        if (operator.kind >= K.FirstAssignment && operator.kind <= K.LastAssignment) {
          const signal = signalAt(node.left, scopes)
          if (signal) return writeSignal(node, signal, operator.getText().slice(0, -1), node.right, scopes)
          if (ts.isArrayLiteralExpression(node.left) || ts.isObjectLiteralExpression(node.left)) ctx.report('destructuring assignment')
          noteMutation(node.left, scopes)
        }
        break
      }
      case K.PrefixUnaryExpression:
      case K.PostfixUnaryExpression:
        if (node.operator === K.PlusPlusToken || node.operator === K.MinusMinusToken) {
          const signal = signalAt(node.operand, scopes)
          if (signal) return writeSignal(node, signal, node.operator === K.PlusPlusToken ? '+' : '-', undefined, scopes)
          noteMutation(node.operand, scopes)
        }
        break
      case K.DeleteExpression: noteMutation(node.expression, scopes); break
      case K.CallExpression: return visitCall(node, scopes)
      case K.ShorthandPropertyAssignment: {
        const name = node.name.text
        const bound = binding(name, scopes)
        const signal = bound && signalAt(node.name, scopes)
        if (signal) {
          s.appendRight(at(node.name), `${name}: `)
          return readSignal(node.name, signal, scopes)
        }
        if (bound) {
          if (bound.kind === 'props') { s.appendRight(at(node.name), `${name}: `); return passProps(node.name) }
          const reached = reach(bound, name, true)
          if (reached !== name) replace(at(node.name), end(node.name), `${name}: ${reached}`)
        }
        else if (!isLocal(name, scopes)) {
          const used = useFree(name)
          if (used !== name) replace(at(node.name), end(node.name), `${name}: ${used}`)
        }
        return
      }
      case K.PropertyAssignment:
        // A build option of @nuxt/scripts: here a vendor's script always comes from the vendor.
        if (node.name.getText() === 'bundle' && node.initializer.kind === K.FalseKeyword) {
          const { properties } = node.parent
          const next = properties[properties.indexOf(node) + 1]
          const before = properties[properties.indexOf(node) - 1]
          s.remove(next || !before ? at(node) : end(before), next ? at(next) : end(node))
          return
        }
        if (ts.isComputedPropertyName(node.name)) visit(node.name.expression, scopes)
        return visit(node.initializer, scopes)
      case K.TypeReference:
      case K.ExpressionWithTypeArguments: return visitTypeName(node, scopes)
      case K.TypeQuery: {
        const root = leftmost(node.exprName)
        const bound = binding(root.text, scopes)
        if (bound) replace(at(root), end(root), ctx.mode === 'setup' && !bound.field ? root.text : reach(bound, root.text))
        else if (!isLocal(root.text, scopes)) replace(at(root), end(root), useValue(root.text))
        node.typeArguments?.forEach(argument => visit(argument, scopes))
        return
      }
      case K.AsExpression:
      case K.SatisfiesExpression:
        visit(node.expression, scopes)
        if (ctx.mode === 'template') s.remove(end(node.expression), end(node))
        else visit(node.type, scopes)
        return
      case K.ArrowFunction:
      case K.FunctionExpression:
      case K.FunctionDeclaration:
      case K.MethodDeclaration:
      case K.GetAccessor:
      case K.SetAccessor:
      case K.Constructor: {
        const own = new Set()
        node.parameters.forEach(parameter => namesOfPattern(parameter.name, own))
        const inner = [...scopes, own]
        node.typeParameters?.forEach(parameter => visit(parameter, inner))
        node.parameters.forEach(parameter => visitDeclaration(parameter, inner))
        visit(node.type, inner)
        visit(node.body, inner)
        return
      }
      case K.Block:
      case K.CaseBlock:
      case K.SourceFile: {
        const own = node.kind === K.CaseBlock ? new Set(node.clauses.flatMap(clause => [...declaredIn(clause)])) : node.kind === K.SourceFile ? new Set() : declaredIn(node)
        ts.forEachChild(node, child => visit(child, [...scopes, own]))
        return
      }
      case K.ForStatement:
      case K.ForOfStatement:
      case K.ForInStatement: {
        const own = new Set()
        if (node.initializer && ts.isVariableDeclarationList(node.initializer)) node.initializer.declarations.forEach(d => namesOfPattern(d.name, own))
        ts.forEachChild(node, child => visit(child, [...scopes, own]))
        return
      }
      case K.CatchClause: {
        const own = new Set()
        if (node.variableDeclaration) namesOfPattern(node.variableDeclaration.name, own)
        visit(node.block, [...scopes, own])
        return
      }
      case K.VariableDeclaration: return visitDeclaration(node, scopes)
      case K.Parameter: return visitDeclaration(node, scopes)
      case K.PropertySignature:
      case K.MethodSignature:
      case K.TypeParameter:
      case K.NamedTupleMember:
        ts.forEachChild(node, (child) => { if (child !== node.name) visit(child, scopes) })
        return
      case K.InterfaceDeclaration:
      case K.TypeAliasDeclaration:
      case K.EnumDeclaration:
      case K.ClassDeclaration:
        ts.forEachChild(node, (child) => { if (child !== node.name) visit(child, scopes) })
        return
      case K.TypePredicate: visit(node.type, scopes); return
    }
    ts.forEachChild(node, child => visit(child, scopes))
  }

  const leftmost = name => (ts.isQualifiedName(name) ? leftmost(name.left) : name)

  function visitDeclaration(node, scopes) {
    const pattern = (name) => {
      if (ts.isIdentifier(name)) return
      for (const element of name.elements) {
        if (ts.isOmittedExpression(element)) continue
        if (element.propertyName && ts.isComputedPropertyName(element.propertyName)) visit(element.propertyName.expression, scopes)
        pattern(element.name)
        visit(element.initializer, scopes)
      }
    }
    pattern(node.name)
    visit(node.type, scopes)
    visit(node.initializer, scopes)
  }

  function metaProperty(node) {
    if (!ts.isMetaProperty(node.expression)) return undefined
    const known = { client: ['@core/platform', 'isClient'], server: ['@core/platform', 'isServer'], dev: [CORE_MODULE, 'isDevMode'] }[node.name.text]
    if (!known) { ctx.report(`import.meta.${node.name.text}`); return undefined }
    if (ctx.mode === 'template') ctx.exposeImport(...known)
    else ctx.addImport(...known)
    return known[1] === 'isDevMode' ? 'isDevMode()' : known[1]
  }

  function useFree(name) {
    if (ctx.mode === 'template') return ctx.useInTemplate(name)
    return useValue(name)
  }

  function visitIdentifier(node, scopes) {
    const name = node.text
    if (isLocal(name, scopes)) return
    if (isAttrs(node, scopes)) {
      const self = ctx.mode === 'template' ? '' : 'this.'
      if (ctx.mode === 'template') ctx.exposeImport('@ui', 'attrsOf')
      else ctx.addImport('@ui', 'attrsOf')
      return replace(at(node), end(node), `attrsOf(${self}rootClass(), ${self}rootAttrs())`)
    }
    const signal = signalAt(node, scopes)
    if (signal) return readSignal(node, signal, scopes)
    const bound = binding(name, scopes)
    if (bound) {
      if (bound.kind === 'props') return passProps(node)
      if (bound.kind === 'emit') { ctx.report('passes emit on'); return }
      const reached = reach(bound, name, !ctx.calling && !(node.parent && ts.isCallExpression(node.parent) && node.parent.expression === node))
      if (reached !== name) replace(at(node), end(node), reached)
      return
    }
    const used = useFree(name)
    if (used !== name) replace(at(node), end(node), used)
  }

  /** The props object itself: one whose members read the inputs. */
  function passProps(node) {
    const self = ctx.mode === 'template' ? '' : 'this.'
    if (ctx.mode === 'template') ctx.exposeImport('@core/lifecycle', 'inputsOf')
    else ctx.addImport('@core/lifecycle', 'inputsOf')
    replace(at(node), end(node), `inputsOf({ ${[...ctx.props.values()].map(({ field }) => `${field}: ${self}${field}`).join(', ')} })`)
  }

  /** Whether a ref is something a function is given and never writes: a signal of any kind will do. */
  function isOnlyRead(node) {
    let { parent } = node
    while (parent && (ts.isUnionTypeNode(parent) || ts.isParenthesizedTypeNode(parent))) ({ parent } = parent)
    if (!parent || !(ts.isParameter(parent) || ts.isPropertySignature(parent))) return false
    const source = parent.getSourceFile()
    const name = parent.name.getText()
    if (ts.isPropertySignature(parent)) {
      let owner = parent.parent
      while (owner && !ts.isParameter(owner) && !ts.isInterfaceDeclaration(owner) && !ts.isTypeAliasDeclaration(owner)) owner = owner.parent
      const isGiven = owner && (ts.isParameter(owner) || new RegExp(`[(,]\\s*(?:\\w+|\\{[^}]*\\})\\??:\\s*${owner.name.text}\\b`).test(source.text))
      if (!isGiven) return false
    }
    return !new RegExp(`\\b${name}\\.value[\\w.[\\]]*\\s*(?:=(?![=>])|\\+\\+|--|[-+*/]=|\\?\\?=|\\|\\|=)`).test(source.text)
  }

  function visitTypeName(node, scopes) {
    const name = node.kind === K.TypeReference ? node.typeName : node.expression
    const root = ts.isIdentifier(name) || ts.isQualifiedName(name) ? leftmost(name) : undefined
    // `Readonly<Ref<T>>` is what a read-only signal is.
    const [argument] = node.typeArguments ?? []
    if (root?.text === 'Readonly' && argument && ts.isTypeReferenceNode(argument) && /^(Ref|ShallowRef|ComputedRef)$/.test(argument.typeName.getText())) {
      ctx.addImport(CORE_MODULE, 'Signal', 'Signal', true)
      replace(at(node), at(argument) + argument.typeName.getText().length, 'Signal')
      s.remove(end(argument), end(node))
      argument.typeArguments?.forEach(one => visit(one, scopes))
      return
    }
    if (root && !isLocal(root.text, scopes) && !ctx.localTypes?.has(root.text)) {
      const isRead = /^(Ref|ShallowRef)$/.test(root.text) && isOnlyRead(node)
      const used = isRead ? ctx.addImport(CORE_MODULE, 'Signal', 'Signal', true) : useType(root.text)
      if (used !== root.text) replace(at(root), end(root), used)
      if (used === 'Type' && !node.typeArguments) s.appendLeft(end(node), '<unknown>')
    }
    node.typeArguments?.forEach(one => visit(one, scopes))
  }

  function visitCall(node, scopes) {
    const callee = node.expression
    if (ts.isIdentifier(callee) && !isLocal(callee.text, scopes)) {
      const name = callee.text
      const bound = binding(name, scopes)
      if (bound?.kind === 'emit' || (ctx.mode === 'template' && name === '$emit')) return visitEmit(node, scopes)
      const special = !bound && ctx.mode !== 'template' && SPECIAL_CALLS[name]
      if (special && !ctx.explicitImports?.has(name)) { if (special(node, scopes)) return }
      else if (special && special(node, scopes)) return
    }
    if (ts.isPropertyAccessExpression(callee) && MUTATORS.has(callee.name.text)) noteMutation(callee, scopes)
    ts.forEachChild(node, child => visit(child, scopes))
  }

  function visitEmit(node, scopes) {
    const [event, ...values] = node.arguments
    if (!event || !ts.isStringLiteralLike(event)) return ctx.report('emits an event whose name is computed')
    const self = ctx.mode === 'template' ? '' : 'this.'
    const update = /^update:(.+)$/.exec(event.text)
    const model = update && ctx.models?.has(update[1])
    const target = model ? `${self}${update[1]}.set` : `${self}${outputName(update ? `${update[1]}Change` : event.text)}.emit`
    const open = values.length > 1 ? '([' : '('
    replace(at(node), values.length ? at(values[0]) : end(node), values.length ? `${target}${open}` : `${target}()`)
    values.forEach(value => visit(value, scopes))
    if (values.length > 1) s.appendLeft(end(values.at(-1)), ']')
    if (values.length > 1) ctx.report(`emits ${event.text} with ${values.length} values`, 'note')
  }

  const rename = (node, module, name) => {
    ctx.addImport(module, name)
    replace(at(node), end(node), name)
  }
  const SPECIAL_CALLS = {
    ref: (node, scopes) => refCall(node, scopes, true),
    shallowRef: (node, scopes) => refCall(node, scopes, false),
    computed(node, scopes) {
      const [options] = node.arguments
      if (!options || !ts.isObjectLiteralExpression(options)) return false
      rename(node.expression, '@core/reactivity', 'writableComputed')
      node.typeArguments?.forEach(argument => visit(argument, scopes))
      visit(options, scopes)
      return true
    },
    readonly(node, scopes) {
      rename(node.expression, '@core/reactivity', 'asReadonly')
      node.arguments.forEach(argument => visit(argument, scopes))
      return true
    },
    toRef(node, scopes) {
      const [source, key] = node.arguments
      if (key && ts.isIdentifier(source) && binding(source.text, scopes)?.kind === 'props' && ts.isStringLiteralLike(key)) {
        replace(at(node), end(node), `this.${key.text}`)
        return true
      }
      if (key) return false
      if (ts.isArrowFunction(source)) rename(node.expression, CORE_MODULE, 'computed')
      else return false
      visit(source, scopes)
      return true
    },
    // The scope and the route name they are given only told their types something.
    useI18n(node) {
      if (!node.arguments.length) return false
      ctx.addImport('@core/i18n', 'useI18n')
      replace(at(node), end(node), 'useI18n(/* global */)')
      return true
    },
    useRoute(node) {
      ctx.addImport('@core/routing/router', 'useRoute')
      replace(at(node), end(node), 'useRoute()')
      return true
    },
    resolveComponent(node) {
      const [name] = node.arguments
      if (!ts.isStringLiteralLike(name)) return false
      const component = ctx.useComponentValue?.(name.text, { lazy: true })
      if (!component) return false
      replace(at(node), end(node), component)
      return true
    },
    storeToRefs(node, scopes) {
      s.remove(at(node), at(node.arguments[0]))
      visit(node.arguments[0], scopes)
      s.remove(end(node.arguments[0]), end(node))
      return true
    },
  }
  function refCall(node, scopes, deepAllowed) {
    const deep = deepAllowed && ctx.isDeep?.(node)
    rename(node.expression, deep ? '@core/reactivity' : CORE_MODULE, deep ? 'deepSignal' : 'signal')
    node.typeArguments?.forEach(argument => visit(argument, scopes))
    node.arguments.forEach(argument => visit(argument, scopes))
    if (node.arguments.length) return true
    const [type] = node.typeArguments ?? []
    if (!type) replace(end(node.expression), end(node), '<any>(undefined)')
    else {
      s.appendLeft(end(type), ' | undefined')
      s.appendLeft(end(node) - 1, 'undefined')
    }
    return true
  }

  return { visit, visitDeclaration, useValue, useType, signalAt, declaredIn, namesOfPattern, at, end, typeOf, text, INJECTION_CALL }
}
const CORE_MODULE = '@angular/core'
const TEMPLATE_WORDS = new Set(['as', 'let', 'in', 'of', 'if', 'track', 'typeof', 'void'])
