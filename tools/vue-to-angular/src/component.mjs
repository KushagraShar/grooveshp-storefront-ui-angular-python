// Turns one `.vue` file into an Angular component: `<name>.ts`, `<name>.html`, `<name>.i18n.ts` and `<name>.css`.
import { posix } from 'node:path'
import { createImports, explicitImports, lazyComponent, mapExplicitImport } from './imports.mjs'
import { LIBRARY_TYPES, LIBRARY_VALUES } from './libraries.mjs'
import { camel, kebab, targetPath } from './names.mjs'
import { printTemplate } from './print.mjs'
import { createRewriter, outputName } from './rewrite.mjs'
import { createTemplateGenerator } from './template.mjs'

const CORE = '@angular/core'
const INLINE_TEMPLATE_LINES = 10
const GLOBALS = new Set('Math Object Number String Array Boolean JSON Date Map Set Intl window document navigator parseInt parseFloat isNaN encodeURIComponent decodeURIComponent Infinity NaN console Symbol RegExp Promise URL Error BigInt location CSS'.split(' '))
const NATIVE_LITERALS = new Set(['undefined', '$event', '$any'])
/** Names Vue's templates have by themselves: the field that holds each, and how it is made. */
const TEMPLATE_GLOBALS = {
  $t: ['i18n', 't'], $n: ['i18n', 'n'], $d: ['i18n', 'd'], $te: ['i18n', 'te'], $tm: ['i18n', 'tm'], $rt: ['i18n', 'rt'], $i18n: ['i18n'],
  $route: ['route'], $router: ['router'], $localePath: ['localePath'], $config: ['runtimeConfig'],
}
const TEMPLATE_GLOBAL_SOURCES = { i18n: ['@core/i18n', 'useI18n'], route: ['@core/routing/router', 'useRoute'], router: ['@core/routing/router', 'useRouter'], localePath: ['@core/i18n', 'useLocalePath'], runtimeConfig: ['@core/runtime-config', 'useRuntimeConfig'] }

export function convertComponent(tools, env, relFile) {
  const { ts, MagicString, yaml } = tools
  const { oracle, names, catalogue, deepRefs, parseExpression } = env
  const K = ts.SyntaxKind
  const about = catalogue.describe(relFile)
  const { path: file, source, descriptor, sourceFile, statements } = about
  const className = catalogue.classNameOf(relFile)
  const target = targetPath(relFile)
  const baseName = posix.basename(target)
  const issues = []
  const report = issue => issues.push(issue)
  about.issues.forEach(report)

  const s = new MagicString(source)
  const imports = createImports([className])
  const localTypes = new Set()
  const explicit = new Map()
  const explicitComponents = new Map()
  const bindings = new Map()
  const models = new Map()
  const propsByName = new Map()
  const templateUses = new Set()
  const valueUses = new Set()
  const publicNames = new Set()
  /** `createReusableTemplate()`: the tag that holds a piece of template, and the one that draws it. */
  const reusable = new Map()

  /** What an async setup calls the function that takes it back into the component. */
  const scopeCall = /\bscope\b/.test(source) ? 'within' : 'scope'

  // ---- what the script brings in -------------------------------------------------------------------------------------
  const plainScript = descriptor.script
  const plainSource = plainScript && ts.createSourceFile(file, source.slice(0, plainScript.loc.start.offset).replace(/[^\n]/g, ' ') + plainScript.content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const plainStatements = plainSource ? [...plainSource.statements] : []
  for (const statement of [...plainStatements, ...statements].filter(ts.isImportDeclaration)) {
    if (!statement.importClause) { imports.side(statement.moduleSpecifier.text); continue }
    for (const entry of explicitImports(ts, statement)) {
      const resolved = names.resolveSpecifier(entry.specifier, relFile)
      explicit.set(entry.local, entry)
      if (resolved?.endsWith('.vue') && entry.exported === 'default') explicitComponents.set(entry.local, resolved)
      if (entry.specifier === '#components') {
        const from = names.components.get(entry.exported)
        if (from && names.isOwn(from)) explicitComponents.set(entry.local, from)
      }
    }
  }
  const useImport = (entry, local) => {
    if (entry.specifier === '#components') return useComponentValue(entry.exported) ?? local
    return mapExplicitImport(entry, { names, relFile, imports, catalogue, values: LIBRARY_VALUES, types: LIBRARY_TYPES, report }) ?? local
  }
  function useComponentValue(name, { lazy = false } = {}) {
    const meta = catalogue.component(name, relFile, explicitComponents)
    if (!meta) return undefined
    catalogue.noteUse(meta.file, { classes: true, attrs: true })
    if (lazy && meta.lazy && meta.file) return lazyComponent(imports, names.importPath(meta.file, relFile), meta.className)
    return importClass(meta)
  }
  const importClass = meta => imports.add(meta.file ? names.importPath(meta.file, relFile) : meta.importPath, meta.className)

  // ---- bindings of `<script setup>` ------------------------------------------------------------------------------------
  const propsCall = about.propsCall
  const propsStatement = propsCall && statements.find(statement => statement.pos <= propsCall.pos && propsCall.end <= statement.end)
  const hasAttrs = /\buseAttrs\(|\$attrs\b/.test(source)
  const fallsThrough = about.options.inheritAttrs !== 'false' && !(/\$attrs\b|v-bind="attrs"/.test(descriptor.template?.content ?? ''))
  const taken = catalogue.taken(relFile)
  const takes = { classes: taken.classes || hasAttrs, attrs: taken.attrs || hasAttrs }

  for (const prop of about.props) propsByName.set(prop.name, { field: prop.name, type: typeOfProp(prop) })
  for (const model of about.models) models.set(model.name, model)

  function typeOfProp(prop) {
    if (!propsCall) return undefined
    const type = oracle.typeAt(file, propsCall.getStart(), propsCall.end)
    const member = type?.getProperty(prop.name)
    return member && oracle.checker.getTypeOfSymbol(member)
  }

  const stripUndefined = type => type.replace(/^\s*undefined\s*\|\s*|\s*\|\s*undefined\s*$/g, '')
  /** The names a destructuring brings in, as nodes. */
  const namesWithin = pattern => pattern.elements.flatMap(element => (ts.isOmittedExpression(element) ? [] : ts.isIdentifier(element.name) ? [element.name] : namesWithin(element.name)))
  const templateRefs = collectTemplateRefs()
  const members = [] // fields and methods, in the order of the source
  const setupStatements = []

  const initializerCall = d => (d.initializer && ts.isCallExpression(d.initializer) && ts.isIdentifier(d.initializer.expression) ? d.initializer.expression.text : undefined)
  const isMacro = name => /^(defineProps|withDefaults|defineEmits|defineModel|defineSlots|defineOptions|defineExpose|definePageMeta|defineI18nRoute|defineRouteRules)$/.test(name ?? '')

  const usedNames = new Set([...propsByName.keys(), ...about.emits.map(emit => outputName(emit.event)), ...models.keys(), 'rootClass', 'rootAttrs', 'slots'])
  function freeName(wanted, renamed = name => `resolved${name.charAt(0).toUpperCase()}${name.slice(1)}`) {
    let name = wanted
    while (usedNames.has(name)) name = renamed(name)
    usedNames.add(name)
    return name
  }

  const mode = decideMode()
  const isClass = mode === 'class'
  collectBindings()

  /** Class fields when nothing needs a prop, or an answer, before the component is drawn; else one `setup` view model. */
  function decideMode() {
    let reason
    const readsProps = (node) => {
      if (reason) return
      if (ts.isAwaitExpression(node) || (ts.isForOfStatement(node) && node.awaitModifier)) { reason = 'await'; return }
      if (ts.isFunctionLike(node)) {
        const call = node.parent
        // A getter over props that a composable may read at once.
        if (ts.isCallExpression(call) && /^(use[A-Z]|setup[A-Z]|provide[A-Z])/.test(call.expression.getText()) && mentionsProps(node)) reason = 'getter'
        if (ts.isCallExpression(call) && call.expression.getText() === 'watch' && /immediate: true/.test(call.getText()) && mentionsProps(call.arguments[0])) reason = 'immediate'
        return
      }
      if (isPropsRead(node)) { reason = 'props'; return }
      if (ts.isCallExpression(node) && /^(toRefs|toRef)$/.test(node.expression.getText())) return
      if (ts.isCallExpression(node) && /^(use[A-Z]|setup[A-Z])/.test(node.expression.getText()) && node.arguments.some(mentionsProps)) { reason = 'argument'; return }
      ts.forEachChild(node, readsProps)
    }
    for (const statement of statements) {
      if (ts.isImportDeclaration(statement) || ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) || ts.isFunctionDeclaration(statement)) continue
      if (statement === propsStatement) continue
      readsProps(statement)
      if (ts.isIfStatement(statement) && /\breturn\b/.test(statement.getText())) reason ??= 'return'
    }
    if (!reason && statements.some(hasInnerThis)) reason = 'function'
    if (!reason && statements.some(statement => ts.isVariableStatement(statement) && statement.declarationList.declarations.some(hasHardPattern))) reason = 'pattern'
    return reason ? 'setup' : 'class'
  }
  function propNamesInScope() {
    const found = new Set()
    if (propsStatement && ts.isVariableStatement(propsStatement)) for (const d of propsStatement.declarationList.declarations) {
      if (ts.isObjectBindingPattern(d.name)) d.name.elements.forEach(element => found.add(element.name.getText()))
      else found.add(d.name.getText())
    }
    for (const statement of statements.filter(ts.isVariableStatement)) for (const d of statement.declarationList.declarations) if (initializerCall(d) === 'toRefs' && ts.isObjectBindingPattern(d.name)) d.name.elements.forEach(element => found.add(element.name.getText()))
    return found
  }
  function isPropsRead(node) {
    return ts.isIdentifier(node) && propNamesInScope().has(node.text) && !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) && !(ts.isPropertyAssignment(node.parent) && node.parent.name === node) && !ts.isBindingElement(node.parent) && !ts.isTypeQueryNode(node.parent)
  }
  function mentionsProps(node) {
    let found = false
    const visit = (one) => { if (isPropsRead(one)) found = true; if (!found) ts.forEachChild(one, visit) }
    visit(node)
    return found
  }
  /** `function` inside a function has a `this` of its own. */
  function hasInnerThis(statement) {
    let found = false
    const visit = (node, depth) => {
      const own = ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isMethodDeclaration(node) || ts.isAccessor(node)
      if (own && (depth > 0 || !ts.isFunctionDeclaration(node) || node.parent !== sourceFile)) found = true
      ts.forEachChild(node, child => visit(child, depth + (own ? 1 : 0)))
    }
    visit(statement, 0)
    return found
  }
  function hasHardPattern(d) {
    return !ts.isIdentifier(d.name) && d.initializer && !isMacro(initializerCall(d)) && initializerCall(d) !== 'createReusableTemplate' && (ts.isArrayBindingPattern(d.name) || d.name.elements.some(element => element.dotDotDotToken || element.initializer || !ts.isIdentifier(element.name)))
  }

  function isStatic(node) {
    if (ts.isLiteralExpression(node) || [K.TrueKeyword, K.FalseKeyword, K.NullKeyword].includes(node.kind)) return true
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) return isStatic(node.expression)
    if (ts.isPrefixUnaryExpression(node)) return isStatic(node.operand)
    if (ts.isBinaryExpression(node)) return isStatic(node.left) && isStatic(node.right)
    if (ts.isArrayLiteralExpression(node)) return node.elements.every(isStatic)
    if (ts.isObjectLiteralExpression(node)) return node.properties.every(property => ts.isPropertyAssignment(property) && !ts.isComputedPropertyName(property.name) && isStatic(property.initializer))
    if (ts.isNewExpression(node)) return /^(Set|Map|RegExp)$/.test(node.expression.getText()) && (node.arguments ?? []).every(isStatic)
    if (ts.isIdentifier(node)) return bindings.get(node.text)?.kind === 'constant'
    return false
  }

  function collectBindings() {
    for (const statement of statements) {
      if (ts.isFunctionDeclaration(statement)) {
        bindings.set(statement.name.text, { kind: 'function', field: isClass ? freeName(statement.name.text, name => `${name}Now`) : undefined })
        continue
      }
      if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) || ts.isEnumDeclaration(statement)) { localTypes.add(statement.name.text); continue }
      if (!ts.isVariableStatement(statement)) continue
      for (const d of statement.declarationList.declarations) bindDeclaration(d, statement)
    }
  }
  function bindDeclaration(d, statement) {
    const call = initializerCall(d)
    if (call === 'defineProps' || call === 'withDefaults') {
      if (ts.isIdentifier(d.name)) bindings.set(d.name.text, { kind: 'props' })
      else for (const element of d.name.elements) {
        if (element.dotDotDotToken) { report('rest of props'); continue }
        const name = (element.propertyName ?? element.name).getText()
        bindings.set(element.name.getText(), { kind: 'prop', field: name, type: propsByName.get(name)?.type })
      }
      return
    }
    if (call === 'toRefs') {
      for (const element of d.name.elements) bindings.set(element.name.getText(), { kind: 'binding', ref: true, classMember: true, field: (element.propertyName ?? element.name).getText(), type: propsByName.get((element.propertyName ?? element.name).getText())?.type })
      return
    }
    if (call === 'defineEmits') { bindings.set(d.name.getText(), { kind: 'emit' }); return }
    if (call === 'defineSlots') return
    if (call === 'createReusableTemplate') {
      const [define, reuse] = d.name.elements.map(element => element.name.getText())
      const id = camel(reuse.replace(/^Reuse/, '').replace(/Template$/, '')).replace(/^./, c => c.toLowerCase())
      reusable.set(define, { id: `${id}Template`, defines: true })
      reusable.set(reuse, { id: `${id}Template` })
      return
    }
    if (call === 'useAttrs') { bindings.set(d.name.getText(), { kind: 'attrs' }); return }
    if (call === 'defineModel') {
      const model = about.models.find(one => one.call === d.initializer || one.call.pos === d.initializer.pos)
      const [name] = ts.isArrayBindingPattern(d.name) ? [d.name.elements[0].name] : [d.name]
      bindings.set(name.getText(), { kind: 'binding', ref: true, classMember: true, field: model.name, type: oracle.valueTypeOfRef(oracle.typeAt(file, name.getStart(), name.end)) })
      return
    }
    if (ts.isIdentifier(d.name)) {
      const name = d.name.text
      const refTemplate = templateRefs.get(call === 'useTemplateRef' ? d.initializer.arguments[0]?.text : name)
      if (call === 'useTemplateRef' || (refTemplate && (call === 'ref' || call === 'shallowRef'))) {
        const field = freeName(name, one => `${one}Element`)
        bindings.set(name, { kind: 'binding', ref: true, classMember: true, field, templateRef: refTemplate ?? { missing: true }, type: oracle.valueTypeOfRef(oracle.typeAt(file, d.name.getStart(), d.name.end)) })
        if (refTemplate) refTemplate.binding = { name, field, declaration: d }
        return
      }
      if (statement.declarationList.flags & ts.NodeFlags.Const && d.initializer && isStatic(d.initializer)) {
        bindings.set(name, { kind: 'constant', classMember: true, expression: name })
        return
      }
      const type = oracle.typeAt(file, d.name.getStart(), d.name.end)
      const ref = oracle.isRef(type)
      bindings.set(name, { kind: 'binding', ref, type: ref ? oracle.valueTypeOfRef(type) : type, declaration: d, nameNode: d.name, field: isClass ? freeName(name) : undefined })
      return
    }
    // `const { a, b: c } = useThing()`: a field for the thing, whose members are used through it.
    const elements = d.name.elements.filter(element => !ts.isOmittedExpression(element))
    const container = isClass ? containerOf(d) : undefined
    for (const element of elements) {
      if (!ts.isIdentifier(element.name)) {
        for (const nameNode of namesWithin(element.name)) {
          const type = oracle.typeAt(file, nameNode.getStart(), nameNode.end)
          const ref = oracle.isRef(type)
          bindings.set(nameNode.text, { kind: 'binding', ref, type: ref ? oracle.valueTypeOfRef(type) : type, nameNode })
        }
        continue
      }
      const name = element.name.text
      const type = oracle.typeAt(file, element.name.getStart(), element.name.end)
      const ref = oracle.isRef(type)
      const member = (element.propertyName ?? element.name).getText().replace(/^['"]|['"]$/g, '')
      bindings.set(name, { kind: 'binding', ref, type: ref ? oracle.valueTypeOfRef(type) : type, field: container && `${container}.${member}`, container, nameNode: element.name })
    }
  }
  function containerOf(d) {
    const call = initializerCall(d)
    if (ts.isIdentifier(d.initializer)) {
      const known = bindings.get(d.initializer.text)
      if (known?.field) return known.field
    }
    if (call === 'storeToRefs' && ts.isIdentifier(d.initializer.arguments[0])) {
      const known = bindings.get(d.initializer.arguments[0].text)
      if (known?.field) return known.field
    }
    const inner = call === 'storeToRefs' && ts.isCallExpression(d.initializer.arguments[0]) ? d.initializer.arguments[0].expression.getText() : call
    const wanted = inner ? { useStoreI18n: 'i18n', useI18n: 'i18n' }[inner] ?? camel(inner.replace(/^use(?=[A-Z])/, '')).replace(/^./, c => c.toLowerCase()) : 'values'
    const existing = members.find(member => member.kind === 'container' && member.text === d.initializer.getText())
    if (existing) return existing.name
    const declared = new Set(statements.filter(ts.isVariableStatement).flatMap(one => one.declarationList.declarations).filter(one => ts.isIdentifier(one.name)).map(one => one.name.text))
    const field = freeName(declared.has(wanted) || statements.some(one => ts.isFunctionDeclaration(one) && one.name.text === wanted) ? `${wanted}State` : wanted, name => `${name}State`)
    members.push({ kind: 'container', name: field, declaration: d, text: d.initializer.getText() })
    return field
  }

  // ---- template refs ----------------------------------------------------------------------------------------------------
  function collectTemplateRefs() {
    const found = new Map()
    const visit = (node, looped) => {
      if (node.type === 1) {
        const within = looped || node.props.some(prop => prop.type === 7 && prop.name === 'for')
        const own = node.props.find(prop => prop.type === 6 && prop.name === 'ref')
        if (own?.value) found.set(own.value.content, { tag: node.tag, looped: within })
        node.children.forEach(child => visit(child, within))
      }
      else if (node.type === 0) node.children.forEach(child => visit(child, looped))
    }
    if (descriptor.template) visit(descriptor.template.ast, false)
    return found
  }

  // ---- rewriting contexts -------------------------------------------------------------------------------------------------
  const markDeep = (signal, node) => {
    const name = signal.kind === 'name' ? node.getText() : signal.kind === 'ref' ? signal.object.getText().split('.').at(-1) : signal.kind === 'store' ? node.name?.text : undefined
    if (name) env.noteDeep(file, name, bindings.get(name)?.nameNode)
  }
  const noteBinding = (bound, name, { value = false, inTemplate }) => {
    if (inTemplate) templateUses.add(bound.container ?? bound.field ?? name)
    if (inTemplate) templateUses.add(`local:${name}`)
    if (value && bound.kind === 'function') valueUses.add(name)
  }
  const scriptContext = {
    mode, base: 0, bindings, props: propsByName, models, explicitImports: explicit, localTypes, useImport, report,
    addImport: imports.add, noteBinding, markDeep, isDeep: node => env.isDeep(file, node), noteAttrs: () => undefined, useComponentValue,
  }
  const rewriterFor = magic => createRewriter({ ts, oracle, names, s: magic, file, relFile, ctx: scriptContext })
  const script = rewriterFor(s)

  /** The checker's words for a type, with what they name imported. */
  function typeText(type, extra = 0) {
    const text = oracle.checker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope | extra)
    if (/import\(|\.\.\.|__VLS/.test(text) || text.length > 200) return 'any'
    for (const [name] of text.matchAll(/(?<![\w.'"-])[A-Z]\w*(?=[<\s\][|&;,)}]|$)/g)) if (names.types.has(name) && !localTypes.has(name)) script.useType(name)
    return text
  }

  // ---- hoisted parts of the template -----------------------------------------------------------------------------------------
  const hoisted = []
  const exposed = new Map()
  const extraFields = new Map()
  let hoistCount = 0
  const componentApi = {
    bindings, propsByName, models, setup: !isClass, report, markDeep, noteBinding,
    addImport: imports.add,
    templateMembers: name => templateUses.add(name),
    exposeToTemplate(name) {
      if (NATIVE_LITERALS.has(name)) return name
      if (TEMPLATE_GLOBALS[name]) {
        const [holder, member] = TEMPLATE_GLOBALS[name]
        const field = holderField(holder)
        return member ? `${field}.${member}` : field
      }
      if (name === '$slots') { componentApi.usesSlots(); return 'slots()' }
      if (name === '$props') { report('$props in the template'); return name }
      const component = explicitComponents.has(name) || (/^[A-Z]/.test(name) && !GLOBALS.has(name) && !bindings.has(name) && !explicit.has(name)) ? useComponentValue(name) : undefined
      const local = component ?? (GLOBALS.has(name) ? name : script.useValue(name))
      exposed.set(local, local)
      return local
    },
    exposeComponent(meta) {
      catalogue.noteUse(meta.file, { classes: true, attrs: true })
      const local = importClass(meta)
      exposed.set(local, local)
      return local
    },
    exposeImport(module, name) {
      imports.add(module, name)
      exposed.set(name, name)
      return name
    },
    exposeField(name, module, factory) {
      const [known] = [...bindings].find(([, bound]) => bound.declaration && initializerCall(bound.declaration) === factory) ?? []
      if (known) { const bound = bindings.get(known); noteBinding(bound, known, { inTemplate: true }); return bound.field ?? `vm.${known}` }
      imports.add(module, factory)
      extraFields.set(name, `${factory}()`)
      return name
    },
    importDirective(module, name) { imports.add(module, name); directives.add(name) },
    importComponent(meta) { directives.add(importClass(meta)) },
    usesSlots() { usesSlots = true },
    noteUse: (meta, given) => catalogue.noteUse(meta.file, given),
    noteRoot: meta => catalogue.noteRoot(relFile, meta.file),
    explicitComponents, reusable, takes, fallsThrough, typeText,
    defaultSlot: about.defaultSlot,
    uniqueTemplateId(name) { let id = name; for (let i = 2; templateIds.has(id) || bindings.has(id) || usedNames.has(id); i++) id = `${name}${i}`; templateIds.add(id); return id },
    templateRef(name) {
      const known = templateRefs.get(name)
      if (!known?.binding) return `${name}Ref`
      return `${known.binding.field}Ref`
    },
    hoist({ node, base, locals, asHandler, scopes }) {
      const name = freeName(asHandler ? `handleEvent${++hoistCount}` : `templateValue${++hoistCount}`)
      const magic = new MagicString(source)
      const rewriter = createRewriter({ ts, oracle, names, s: magic, file, relFile, ctx: { ...scriptContext, base, isFromTemplate: true } })
      const own = new Set(locals.keys())
      rewriter.visit(node, [...scopes, own])
      const parameters = [...locals].map(([local, type]) => `${local}: ${local === '$event' ? 'any' : type}`)
      const isFunction = ts.isArrowFunction(node) || ts.isFunctionExpression(node)
      const takesEvent = asHandler && (isFunction ? node.parameters.length > 0 : /\$event/.test(node.getText()))
      const written = magic.slice(base + node.getStart(), base + node.end)
      report(`template code moved to ${name}()`)
      if (asHandler) {
        if (takesEvent && !isFunction) parameters.push('$event: any')
        const body = ts.isSourceFile(node) ? written : isFunction ? undefined : `${written};`
        const eventParameters = isFunction ? node.parameters.map(parameter => magic.slice(base + parameter.getStart(), base + parameter.end)) : []
        const functionBody = isFunction ? (ts.isBlock(node.body) ? magic.slice(base + node.body.getStart() + 1, base + node.body.end - 1) : `return ${magic.slice(base + node.body.getStart(), base + node.body.end)};`) : body
        const isAsync = (isFunction && node.modifiers?.some(one => one.kind === K.AsyncKeyword)) || /\bawait\b/.test(written)
        hoisted.push({ name, isAsync, parameters: [...eventParameters, ...parameters], body: functionBody })
        const given = [...(takesEvent ? ['$event'] : []), ...locals.keys()]
        const ordered = isFunction ? given : [...locals.keys(), ...(takesEvent ? ['$event'] : [])]
        templateUses.add(name); templateUses.add(`local:${name}`)
        return `${isClass ? '' : 'vm.'}${name}(${ordered.join(', ')})`
      }
      hoisted.push({ name, parameters, body: `return ${written};` })
      templateUses.add(name); templateUses.add(`local:${name}`)
      return `${isClass ? '' : 'vm.'}${name}(${[...locals.keys()].join(', ')})`
    },
    lambda(text) { report(`handler of a dynamic component: ${text}`); return `() => ${text.split(';')[0]}` },
    /** `v-bind="props"` on a component that declares the same props. */
    expandProps(name, meta) {
      const isProps = name === '$props' || bindings.get(name)?.kind === 'props'
      if (!isProps) return undefined
      return [...propsByName.keys()].filter(prop => meta.props.has(prop))
    },
  }
  const directives = new Set()
  const templateIds = new Set(['content', 'defaultSlot', 'slots', 'vm', 'state'])
  let usesSlots = false

  function holderField(holder) {
    const [module, factory] = TEMPLATE_GLOBAL_SOURCES[holder]
    const existing = [...bindings].find(([, bound]) => bound.container === holder || (bound.declaration && initializerCall(bound.declaration) === factory))
    if (existing) {
      const [name, bound] = existing
      if (bound.container) { templateUses.add(bound.container); return bound.container }
      noteBinding(bound, name, { inTemplate: true })
      return bound.field ?? `vm.${name}`
    }
    imports.add(module, factory)
    extraFields.set(holder, holder === 'i18n' && messages ? undefined : `${factory}()`)
    if (holder === 'i18n' && messages) { imports.add('@core/i18n', 'useComponentI18n'); extraFields.set(holder, 'useComponentI18n(MESSAGES)'); messagesUsed = true }
    return holder
  }

  // ---- texts and styles --------------------------------------------------------------------------------------------------------
  const i18nBlock = descriptor.customBlocks.find(block => block.type === 'i18n')
  const messages = i18nBlock && (i18nBlock.lang === 'json' ? JSON.parse(i18nBlock.content) : yaml.parse(i18nBlock.content))
  let messagesUsed = false

  // ---- the template, first: it says which members it needs ------------------------------------------------------------------------
  let templateNodes = []
  if (descriptor.template) {
    const generator = createTemplateGenerator(tools, { oracle, names, file, relFile, source, component: componentApi, catalogue, parseExpression })
    templateNodes = generator.root(descriptor.template.ast)
  }

  // ---- the script ------------------------------------------------------------------------------------------------------------------
  const leading = (node, from = sourceFile) => (ts.getLeadingCommentRanges(from.text, node.getFullStart()) ?? []).map(({ pos, end }) => from.text.slice(pos, end))
  const text = node => s.slice(node.getStart(), node.end)

  // The first comment of the script is about the component when something else stands before the first statement, or a blank line.
  let classDocs = []
  const docsOf = new Map()
  for (const statement of statements) docsOf.set(statement, leading(statement))
  const [firstOfAll] = statements
  if (firstOfAll) {
    const comments = docsOf.get(firstOfAll)
    const ranges = ts.getLeadingCommentRanges(sourceFile.text, firstOfAll.getFullStart()) ?? []
    const apart = ranges.length && /\n\s*\n/.test(sourceFile.text.slice(ranges[0].end, ranges[1]?.pos ?? firstOfAll.getStart()))
    const aboutStatement = ts.isFunctionDeclaration(firstOfAll) || ts.isInterfaceDeclaration(firstOfAll) || ts.isTypeAliasDeclaration(firstOfAll)
    if (comments.length > 1 || apart || firstOfAll === propsStatement || (comments[0]?.startsWith('/**') && !aboutStatement)) {
      classDocs = [comments[0]].filter(Boolean)
      docsOf.set(firstOfAll, comments.slice(1))
    }
  }

  const moduleLevel = []
  for (const statement of plainStatements) {
    if (ts.isImportDeclaration(statement)) continue
    if (ts.isExportAssignment(statement)) { report('a component written with defineComponent'); continue }
    rewriterFor(s).visit(statement)
    moduleLevel.push([...leading(statement, plainSource), s.slice(statement.getStart(), statement.end)].join('\n'))
  }

  const fields = []
  const constructorBody = []
  const setupBody = []
  const exposes = []
  let awaited = false
  let hasAwait = false

  const removable = new Set() // types only the props macro named
  for (const statement of statements) {
    if (ts.isImportDeclaration(statement)) continue
    const docs = docsOf.get(statement)
    if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) || ts.isEnumDeclaration(statement)) {
      if (isOnlyForMacros(statement)) { removable.add(statement.name.text); continue }
      script.visit(statement)
      moduleLevel.push([...docs, text(statement)].join('\n'))
      continue
    }
    if (ts.isExpressionStatement(statement) && ts.isCallExpression(statement.expression)) {
      const name = statement.expression.expression.getText()
      if (name === 'defineExpose') { expose(statement.expression.arguments[0]); continue }
      if (isMacro(name)) continue
    }
    if (ts.isVariableStatement(statement)) { variableStatement(statement, docs); continue }
    if (ts.isFunctionDeclaration(statement)) {
      if (isClass) fields.push({ kind: 'method', statement, name: bindings.get(statement.name.text).field, docs })
      else setupBody.push({ docs, node: statement })
      continue
    }
    if (isClass) constructorBody.push({ docs, node: statement })
    else setupBody.push({ docs, node: statement })
  }

  function isOnlyForMacros(statement) {
    const name = statement.name.text
    let count = 0
    const visit = (node) => { if (ts.isIdentifier(node) && node.text === name) count++; ts.forEachChild(node, visit) }
    visit(sourceFile)
    if (new RegExp(`\\b${name}\\b`).test(descriptor.template?.content ?? '')) return false
    const macros = [about.propsCall, about.emitsCall].filter(Boolean).map(call => call.typeArguments?.[0]).filter(Boolean)
    const direct = macros.some(node => ts.isTypeReferenceNode(node) && node.typeName.getText() === name)
    return direct && count === 2 && !(statement.heritageClauses?.length) && !statement.typeParameters && (ts.isInterfaceDeclaration(statement) || ts.isTypeLiteralNode(statement.type))
  }

  function variableStatement(statement, docs) {
    const kept = []
    for (const d of statement.declarationList.declarations) {
      const call = initializerCall(d)
      if (isMacro(call) || call === 'toRefs' || call === 'useAttrs' || call === 'createReusableTemplate') continue
      const bound = ts.isIdentifier(d.name) ? bindings.get(d.name.text) : undefined
      if (bound?.templateRef) continue
      if (bound?.kind === 'constant') {
        script.visit(d)
        moduleLevel.push([...docs, `const ${text(d)};`].join('\n'))
        continue
      }
      kept.push(d)
    }
    if (!kept.length) return
    if (!isClass) { setupBody.push({ docs, node: statement, kept: kept.length === statement.declarationList.declarations.length ? undefined : kept }); return }
    const isConst = Boolean(statement.declarationList.flags & ts.NodeFlags.Const)
    for (const d of kept) {
      if (ts.isIdentifier(d.name)) fields.push({ kind: 'field', declaration: d, name: bindings.get(d.name.text).field, isConst, docs })
      else {
        const container = members.find(member => member.kind === 'container' && member.declaration === d)
        if (container) fields.push({ kind: 'container', declaration: d, name: container.name, isConst: true, docs })
      }
    }
  }
  function expose(object) {
    for (const property of object?.properties ?? []) {
      const name = property.name.getText()
      const local = ts.isShorthandPropertyAssignment(property) ? name : ts.isPropertyAssignment(property) && ts.isIdentifier(property.initializer) ? property.initializer.text : undefined
      const bound = local && bindings.get(local)
      if (bound?.classMember) { publicNames.add(bound.field); continue }
      if (isClass && bound?.field === name) publicNames.add(name)
      else exposes.push({ name, property, local })
    }
  }

  // ---- inputs, outputs, refs --------------------------------------------------------------------------------------------------------
  const inputLines = []
  const indexedTypes = new Map()
  const addDocs = docs => docs.map(doc => `${doc.replace(/\n\s*\*/g, '\n *')}\n`).join('')
  const typeCache = new Map()
  const typeNodeText = (node) => {
    if (!typeCache.has(node)) { script.visit(node); typeCache.set(node, text(node)) }
    return typeCache.get(node)
  }
  for (const prop of about.props) inputLines.push(inputLine(prop))
  function propType(prop) {
    if (prop.typeNode) return typeNodeText(prop.typeNode)
    if (prop.indexed) {
      const { typeNode, key } = prop.indexed
      let base = indexedTypes.get(typeNode)
      if (!base) {
        const written = typeNodeText(typeNode)
        base = written.length > 40 ? 'Props' : written
        if (base === 'Props' && !localTypes.has('Props')) moduleLevel.push(`type Props = ${written};`)
        indexedTypes.set(typeNode, base)
      }
      return `${base}['${key}']`
    }
    return prop.typeText ?? 'unknown'
  }
  function defaultText(property, type) {
    if (!property) return undefined
    if (ts.isMethodDeclaration(property)) { report('default written as a method'); return 'undefined' }
    const value = ts.isShorthandPropertyAssignment(property) ? property.name : property.initializer ?? property
    script.visit(value)
    if (ts.isArrowFunction(value) && !/=>/.test(type)) {
      const { body } = value
      if (ts.isBlock(body)) return `(${text(value)})()`
      return ts.isParenthesizedExpression(body) ? text(body.expression) : text(body)
    }
    return text(value)
  }
  function inputLine(prop) {
    const docs = addDocs(prop.docs ?? [])
    const type = propType(prop)
    const fallback = prop.destructuredDefault ? (script.visit(prop.destructuredDefault), text(prop.destructuredDefault)) : defaultText(prop.default, type)
    if (!prop.optional && fallback === undefined) { imports.add(CORE, 'input'); return `${docs}readonly ${prop.name} = input.required<${type}>();` }
    imports.add(CORE, 'input')
    if (fallback === undefined || fallback === 'undefined') {
      if (prop.boolean && fallback === undefined) { imports.add(CORE, 'booleanAttribute'); return `${docs}readonly ${prop.name} = input(false, { transform: booleanAttribute });` }
      return `${docs}readonly ${prop.name} = input<${stripUndefined(type)}>();`
    }
    if (prop.boolean && fallback === 'false') { imports.add(CORE, 'booleanAttribute'); return `${docs}readonly ${prop.name} = input(false, { transform: booleanAttribute });` }
    imports.add('@ui', 'orDefault')
    const own = stripUndefined(type)
    return `${docs}readonly ${prop.name} = input<${own}, ${own} | undefined>(${fallback}, { transform: orDefault<${own}>(${fallback}) });`
  }
  for (const model of about.models) {
    imports.add(CORE, 'model')
    const type = model.typeNode ? typeNodeText(model.typeNode) : model.typeText ?? 'unknown'
    if (model.hasAccessors) report('defineModel with get/set')
    const fallback = defaultText(model.default, type)
    const docs = addDocs(leading(statementOf(model.call)))
    if (model.required) inputLines.push(`${docs}readonly ${model.name} = model.required<${type}>();`)
    else if (fallback === undefined) inputLines.push(type === 'boolean' ? `${docs}readonly ${model.name} = model(false);` : `${docs}readonly ${model.name} = model<${stripUndefined(type)}>();`)
    else inputLines.push(`${docs}readonly ${model.name} = model<${type}>(${fallback});`)
  }
  function statementOf(node) { let one = node; while (one.parent !== sourceFile) one = one.parent; return one }

  const outputLines = []
  for (const emit of about.emits) {
    const update = /^update:(.+)$/.exec(emit.event)
    if (update && models.has(camel(update[1]))) continue
    const name = outputName(update ? `${update[1]}Change` : emit.event)
    imports.add(CORE, 'output')
    outputLines.push(`${addDocs(emit.docs)}readonly ${name} = output${emitType(emit)}();`)
  }
  function emitType(emit) {
    if (emit.types === undefined || emit.types.some(type => !type)) {
      const given = emittedValues(emit.event)
      if (!given.length) return '<void>'
      return `<${given[0] ? typeText(given[0]) : 'unknown'}>`
    }
    if (!emit.types.length) return '<void>'
    const types = emit.types.map(typeNodeText)
    if (types.length > 1) return `<[${types.join(', ')}]>`
    return `<${types[0]}${emit.optional ? ' | void' : ''}>`
  }
  function emittedValues(event) {
    const found = []
    const visit = (node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && bindings.get(node.expression.text)?.kind === 'emit' && node.arguments[0]?.text === event && node.arguments[1]) found.push(oracle.typeAt(file, node.arguments[1].getStart(), node.arguments[1].end))
      ts.forEachChild(node, visit)
    }
    visit(sourceFile)
    return found
  }

  const refLines = []
  for (const [name, known] of templateRefs) {
    if (!known.binding) continue
    const { field } = known.binding
    const meta = /[A-Z]|-/.test(known.tag) ? catalogue.component(known.tag, relFile, explicitComponents) : undefined
    const query = known.looped ? 'viewChildren' : 'viewChild'
    if (known.looped) report(`ref ${name} in a loop`)
    imports.add(CORE, query)
    const access = publicNames.has(field) ? '' : templateUses.has(field) ? 'protected ' : 'private '
    if (meta) {
      refLines.push(`${access}readonly ${field} = ${query}<${importClass(meta)}>('${field}Ref');`)
      continue
    }
    imports.add(CORE, 'ElementRef', 'ElementRef', true)
    imports.add(CORE, 'computed')
    const type = elementType(known.tag, bindings.get(known.binding.name).type)
    refLines.push(`private readonly ${field}Ref = ${query}<ElementRef<${type}>>('${field}Ref');`)
    refLines.push(`${access}readonly ${field} = computed(() => this.${field}Ref()${known.looped ? '.map(one => one.nativeElement)' : '?.nativeElement'});`)
  }
  for (const [name, bound] of bindings) if (bound.templateRef?.missing) report(`template ref ${name} is on no element`)
  function elementType(tag, type) {
    const known = type && oracle.members(type).map(member => member.symbol?.name).find(one => /^(HTML|SVG)\w*Element$/.test(one ?? ''))
    return known ?? 'HTMLElement'
  }

  // ---- assembling ---------------------------------------------------------------------------------------------------------------------
  const access = (name) => {
    if (publicNames.has(name)) return ''
    return templateUses.has(name) ? 'protected ' : 'private '
  }
  const messagesCall = (written) => {
    if (!messages) return written
    return written.replace(/\buseStoreI18n\((['"][^'"]*['"])\)/, (_, namespace) => { messagesUsed = true; return `useStoreI18n(${namespace}, MESSAGES)` })
      .replace(/\buseI18n\(\)/, () => { messagesUsed = true; imports.add('@core/i18n', 'useComponentI18n'); return 'useComponentI18n(MESSAGES)' })
  }
  const semi = written => (/[;}]$/.test(written) && !/\)\s*}$/.test(written) ? written : `${written};`)

  const fieldLines = []
  const methodLines = []
  if (isClass) {
    for (const field of fields) {
      if (field.kind === 'method') { methodLines.push(methodText(field)); continue }
      const { declaration: d } = field
      if (d.type) script.visit(d.type)
      if (d.initializer) script.visit(d.initializer)
      const type = d.type ? `: ${text(d.type)}` : ''
      const value = d.initializer ? ` = ${messagesCall(text(d.initializer))}` : ''
      fieldLines.push(`${addDocs(field.docs)}${access(field.name)}${field.isConst ? 'readonly ' : ''}${field.name}${type}${value};`)
    }
  }
  function methodText({ statement, name, docs }) {
    const own = new Set()
    script.visit(statement)
    void own
    const isAsync = statement.modifiers?.some(one => one.kind === K.AsyncKeyword)
    const generics = statement.typeParameters ? `<${s.slice(statement.typeParameters[0].getStart(), statement.typeParameters.at(-1).end)}>` : ''
    const parameters = statement.parameters.length ? s.slice(statement.parameters[0].getStart(), statement.parameters.at(-1).end) : ''
    const result = statement.type ? `: ${text(statement.type)}` : ''
    const body = text(statement.body)
    if (valueUses.has(statement.name.text)) return `${addDocs(docs)}${access(name)}readonly ${name} = ${isAsync ? 'async ' : ''}${generics}(${parameters})${result} => ${body};`
    return `${addDocs(docs)}${access(name)}${isAsync ? 'async ' : ''}${statement.asteriskToken ? '*' : ''}${name}${generics}(${parameters})${result} ${body}`
  }

  const constructorLines = constructorBody.map(({ docs, node }) => { script.visit(node); return `${addDocs(docs)}${semi(text(node))}` })

  let viewModel
  if (!isClass) viewModel = setupText()
  function setupText() {
    const lines = []
    for (const entry of setupBody) {
      const { node, docs, kept } = entry
      const own = topLevelAwait(node)
      if (own) hasAwait = true
      const nodes = kept ?? [node]
      nodes.forEach(one => script.visit(one))
      let written
      if (ts.isVariableStatement(node)) {
        const keyword = node.declarationList.flags & ts.NodeFlags.Const ? 'const' : 'let'
        const declarations = kept ?? node.declarationList.declarations
        if (awaited || own) declarations.forEach(d => d.initializer && scoped(d.initializer, own))
        written = declarations.map(d => `${keyword} ${messagesCall(text(d))};`).join('\n')
      }
      else {
        if ((awaited || own) && ts.isExpressionStatement(node)) scoped(node.expression, own)
        else if (awaited) scopedWithin(node)
        written = messagesCall(text(node))
        if (ts.isExpressionStatement(node)) written = semi(written)
      }
      if (own) awaited = true
      lines.push(`${addDocs(docs)}${written}`)
    }
    for (const { name, parameters, body, isAsync } of hoisted) lines.push(`const ${name} = ${isAsync ? 'async ' : ''}(${parameters.join(', ')}) => { ${body} };`)
    const returned = [...bindings].filter(([name, bound]) => !bound.classMember && !['props', 'prop', 'emit', 'attrs', 'constant'].includes(bound.kind) && (templateUses.has(`local:${name}`) || exposes.some(one => one.local === name))).map(([name]) => name)
    returned.push(...hoisted.map(({ name }) => name))
    for (const { name, property, local } of exposes.filter(one => !one.local)) {
      script.visit(property)
      returned.push(text(property))
      void name; void local
    }
    lines.push(returned.length ? `return { ${returned.join(', ')} };` : 'return {};')
    return lines.join('\n')
  }
  function topLevelAwait(node) {
    let found = false
    const visit = (one) => { if (ts.isFunctionLike(one)) return; if (ts.isAwaitExpression(one)) found = true; ts.forEachChild(one, visit) }
    visit(node)
    return found
  }
  /** After an `await` the component is no longer the current one: what registers with it says so through `scope`. */
  function scoped(expression, own) {
    const target = ts.isAwaitExpression(expression) ? expression.expression : expression
    if (own && !awaited && !ts.isAwaitExpression(expression)) return
    if (own && !awaited) return
    if (!needsScope(target)) return
    s.appendRight(target.getStart(), `${scopeCall}(() => `)
    s.appendLeft(target.end, ')')
  }
  function scopedWithin(statement) {
    const visit = (node) => {
      if (ts.isFunctionLike(node)) return
      if (ts.isExpressionStatement(node)) { scoped(node.expression, false); return }
      ts.forEachChild(node, visit)
    }
    visit(statement)
  }
  function needsScope(node) {
    let found = false
    const visit = (one) => {
      if (ts.isFunctionLike(one)) return
      if (ts.isCallExpression(one) && ts.isIdentifier(one.expression) && script.INJECTION_CALL.test(one.expression.text)) found = true
      ts.forEachChild(one, visit)
    }
    visit(node)
    return found
  }

  if (isClass) for (const { name, parameters, body, isAsync } of hoisted) methodLines.push(`protected ${isAsync ? 'async ' : ''}${name}(${parameters.join(', ')}) { ${body} }`)
  for (const { name, property, local } of exposes) {
    if (isClass) {
      if (local && bindings.get(local)) fieldLines.push(`readonly ${name} = this.${bindings.get(local).field};`)
      else { script.visit(property); fieldLines.push(`readonly ${name} = ${text(property.initializer ?? property.name)};`) }
    }
    else methodLines.push(`get ${name}() { return this.${hasAwait ? 'state' : 'vm'}()${hasAwait ? '?' : ''}.${name}; }`)
  }

  const classLines = [...inputLines, ...outputLines]
  if (takes.classes) { imports.add(CORE, 'input'); imports.add('@ui', 'ClassValue', 'ClassValue', true); classLines.push('readonly rootClass = input<ClassValue>();') }
  if (takes.attrs) { imports.add(CORE, 'input'); imports.add('@ui', 'RootAttrs', 'RootAttrs', true); classLines.push('readonly rootAttrs = input<RootAttrs>();') }
  if (usesSlots) {
    imports.add(CORE, 'input'); imports.add(CORE, 'contentChildren'); imports.add('@ui', 'UiSlot'); imports.add('@ui', 'slotMap'); imports.add('@ui', 'SlotMap', 'SlotMap', true)
    classLines.push('readonly slotTemplates = input<SlotMap>();', 'private readonly slotRefs = contentChildren(UiSlot);', 'protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);')
    if (about.defaultSlot === 'template' && about.slots.some(slot => slot.name === 'default')) {
      imports.add(CORE, 'viewChild'); imports.add(CORE, 'TemplateRef', 'TemplateRef', true); imports.add('@ui', 'defaultSlot')
      classLines.push(`private readonly content = viewChild.required<TemplateRef<unknown>>('content');`, 'protected readonly defaultSlot = defaultSlot(this.content, this.slots);')
      templateNodes.unshift({ kind: 'element', tag: 'ng-template', attrs: ['#content'], children: [{ kind: 'element', tag: 'ng-content', attrs: [], children: [], selfClosing: true }] })
      templateNodes.unshift({ kind: 'element', tag: 'ng-content', attrs: ['select="[uiSlot]"'], children: [], selfClosing: true })
    }
  }
  for (const [name, local] of exposed) classLines.push(`protected readonly ${name} = ${local};`)
  for (const [name, value] of extraFields) classLines.push(`protected readonly ${name} = ${value};`)
  for (const [name, bound] of bindings) if (bound.kind === 'constant' && templateUses.has(name)) classLines.push(`protected readonly ${name} = ${name};`)
  classLines.push(...refLines, ...fieldLines)

  const needsModel = !isClass && viewModel
  if (needsModel) {
    const name = hasAwait ? 'state' : 'vm'
    const factory = hasAwait ? 'asyncSetup' : 'setup'
    imports.add('@core/lifecycle', factory)
    const scopeName = new RegExp(`\\b${scopeCall}\\(`).test(viewModel) ? scopeCall : ''
    classLines.push(`protected readonly ${name} = ${factory}(${hasAwait ? 'async ' : ''}(${scopeName}) => {\n${viewModel}\n});`)
    if (templateNodes.length) {
      // Nothing below is created before the setup has run, as in Vue: a child may read what it left behind.
      const outside = templateNodes.filter(node => node.attrs?.includes('#content') || node.attrs?.includes('select="[uiSlot]"'))
      const inside = templateNodes.filter(node => !outside.includes(node))
      const usesModel = /\bvm\./.test(printTemplate(inside))
      templateNodes = [...outside, { kind: 'block', clauses: [{ header: `@if (${name}()${usesModel ? '; as vm' : ''})`, children: inside }] }]
    }
  }
  if (constructorLines.length) classLines.push(`constructor() {\n${constructorLines.join('\n')}\n}`)
  classLines.push(...methodLines)

  const files = {}
  let templateText = printTemplate(templateNodes)
  if (!descriptor.template) templateText = '\n'
  const styles = descriptor.styles.filter(style => style.content.trim())
  if (styles.length) files[`${target}.css`] = styles.map(style => style.content.trim().replace(/:deep\(((?:[^()]|\([^()]*\))*)\)/g, '::ng-deep $1')).join('\n\n') + '\n'
  if (styles.some(style => /v-bind\(/.test(style.content))) report('v-bind() in the styles')
  const whole = styles.length && !styles.every(style => style.scoped)
  if (whole) imports.add(CORE, 'ViewEncapsulation')
  if (messages) {
    if (!messagesUsed) report('texts that no composer reads')
    imports.add(`./${baseName}.i18n`, 'MESSAGES')
    files[`${target}.i18n.ts`] = `export const MESSAGES = ${JSON.stringify(messages, null, 2)};\n`
  }
  imports.add(CORE, 'Component')

  const inline = templateText.split('\n').length <= INLINE_TEMPLATE_LINES && !/[`\\]|\$\{/.test(templateText)
  if (!inline) files[`${target}.html`] = templateText
  const decorator = [
    `selector: '${selectorOf()}'`,
    ...(directives.size ? [`imports: [${[...directives].sort().join(', ')}]`] : []),
    `host: { 'data-host': '' }`,
    ...providersOf(),
    ...(whole ? ['encapsulation: ViewEncapsulation.None'] : []),
    ...(styles.length ? [`styleUrl: './${baseName}.css'`] : []),
    inline ? `template: \`\n${templateText}\`` : `templateUrl: './${baseName}.html'`,
  ]
  function selectorOf() {
    const area = relFile.split('/')[1]
    return relFile === 'app/app.vue' ? 'app-root' : area === 'pages' || area === 'layouts' ? `app-${kebab(className)}` : `app-${kebab(className)}`
  }
  /** What a component holds for those inside it: values it provides, and its ear for their failures. */
  function providersOf() {
    const calls = [...new Set([...sourceFile.text.matchAll(/\b(\w+)\(/g)].map(([, name]) => name))]
    const held = []
    if (calls.some(name => env.providers.has(name))) held.push(['@core/context', 'ContextNode'])
    if (calls.some(name => env.captures.has(name))) held.push(['@core/error-capture', 'ErrorCapture'])
    for (const [module, name] of held) imports.add(module, name)
    return held.length ? [`providers: [${held.map(([, name]) => name).join(', ')}]`] : []
  }
  /** A blank line around members with a comment or a body; plain fields of one kind stand together. */
  function spaced(lines) {
    const kindOf = line => (/ = (input|model)[.<(]/.test(line) ? 'input' : / = output[<(]/.test(line) ? 'output' : /^(private |protected )?readonly \w+ = \w+;$/.test(line) ? 'exposed' : 'state')
    return lines.reduce((whole, line, i) => {
      if (i === 0) return line
      const before = lines[i - 1]
      const together = !line.includes('\n') && !before.includes('\n') && kindOf(line) === kindOf(before)
      return `${whole}${together ? '\n' : '\n\n'}${line}`
    }, '')
  }
  const generic = descriptor.scriptSetup?.attrs.generic
  const body = [
    ...moduleLevel,
    `${classDocs.map(doc => (doc.startsWith('//') ? doc : doc)).join('\n')}${classDocs.length ? '\n' : ''}@Component({\n${decorator.join(',\n')},\n})\nexport class ${className}${typeof generic === 'string' ? `<${generic}>` : ''} {\n${spaced(classLines)}\n}`,
  ].join('\n\n')
  files[`${target}.ts`] = `${imports.print()}\n\n${body}\n`
  return { files, issues, mode, className, target }
}
