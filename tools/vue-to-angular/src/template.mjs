// Turns a Vue template AST into Angular template nodes (see print.mjs), using the rewriter for every expression.
import { NEEDLESS_PROPS } from './catalogue.mjs'
import { camel } from './names.mjs'
import { createRewriter, outputName } from './rewrite.mjs'

const ELEMENT = 1; const TEXT = 2; const COMMENT = 3; const INTERPOLATION = 5; const ATTRIBUTE = 6
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '))
/** Set as DOM properties, as Vue does; the server writes them as attributes. */
const PROPERTIES = { value: 'value', checked: 'checked', disabled: 'disabled', readonly: 'readOnly', selected: 'selected', multiple: 'multiple', required: 'required', hidden: 'hidden', muted: 'muted' }
const BOOLEAN_ATTRIBUTES = new Set('inert open autoplay loop controls playsinline novalidate allowfullscreen async defer ismap reversed itemscope autofocus default nomodule formnovalidate'.split(' '))
/** On a component they would also be attributes of its host element, where the browser acts on them. */
const GLOBAL_ATTRIBUTES = new Set('title id hidden lang dir role tabindex style slot part is popover inert autofocus draggable translate name'.split(' '))
const FRAME_ATTRIBUTES = new Set(['sandbox', 'allow', 'allowfullscreen', 'referrerpolicy', 'csp', 'fetchpriority'])
const KEY_NAMES = { enter: 'enter', esc: 'escape', escape: 'escape', tab: 'tab', space: 'space', up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', delete: 'delete' }
const FOCUS_EVENTS = { focus: 'focusin', blur: 'focusout' }

export function createTemplateGenerator(tools, env) {
  const { ts, MagicString } = tools
  const { oracle, names, file, relFile, source, component, catalogue, parseExpression } = env
  const { report } = component

  const s = new MagicString(source)
  const ctx = {
    mode: 'template', bindings: component.bindings, props: component.propsByName, models: component.models, setup: component.setup,
    report, addImport: component.addImport, explicitImports: undefined,
    useInTemplate: name => component.exposeToTemplate(name),
    markDeep: component.markDeep,
    noteBinding: component.noteBinding,
    exposeImport: component.exposeImport,
  }
  const K = ts.SyntaxKind

  // ---- expressions ----------------------------------------------------------------------------------------------
  /** Parses `text`, found at `offset` of the file, between `before` and `after`; node positions + base = file positions. */
  function parse(text, offset, before = '(', after = ')') {
    const sourceFile = ts.createSourceFile('expression.ts', before + text + after, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    return { sourceFile, base: offset - before.length }
  }
  const unwrap = node => (ts.isParenthesizedExpression(node) && node.parent && ts.isExpressionStatement(node.parent) ? node.expression : node)

  function withBase(base, run) {
    const before = ctx.base
    ctx.base = base
    const rewriter = createRewriter({ ts, oracle, names, s, file, relFile, ctx })
    try { return run(rewriter) }
    finally { ctx.base = before }
  }
  const tidy = text => text.replace(/\s*\n\s*/g, ' ').replace(/([([{]) (?=\S)/g, (m, open) => (open === '{' ? m : open)).replace(/,? ([)\]])/g, '$1').replace(/,(\s*[}])/g, ' }').replace(/ {2,}/g, ' ').trim()

  /** Class lists written over several lines become plain strings. */
  function plainStrings(node, base) {
    const visit = (one) => {
      if (ts.isNoSubstitutionTemplateLiteral(one) && one.text.includes('\n')) {
        s.overwrite(base + one.getStart(), base + one.end, `'${one.text.trim().replace(/\s+/g, ' ')}'`)
      }
      ts.forEachChild(one, visit)
    }
    visit(node)
  }

  /** Comments between the lines of an expression go in front of the element. */
  const asides = []
  function liftComments(node, base) {
    const text = node.getSourceFile().text
    const seen = new Set()
    const visit = (one) => {
      for (const range of [...(ts.getLeadingCommentRanges(text, one.getFullStart()) ?? []), ...(ts.getTrailingCommentRanges(text, one.end) ?? [])]) {
        if (seen.has(range.pos) || range.pos < node.getStart() || range.end > node.end) continue
        seen.add(range.pos)
        asides.push(text.slice(range.pos, range.end).replace(/^\/\/\s?|^\/\*+\s?|\s*\*\/$/g, ''))
        s.remove(base + range.pos, base + range.end)
      }
      ts.forEachChild(one, visit)
    }
    if (/\/\/|\/\*/.test(node.getText())) visit(node)
  }

  function rewrite(node, base, scopes) {
    plainStrings(node, base)
    liftComments(node, base)
    withBase(base, rewriter => rewriter.visit(node, scopes))
    const text = tidy(s.slice(base + node.getStart(), base + node.end))
    return text
  }

  const expressionNode = (exp) => {
    const text = source.slice(exp.loc.start.offset, exp.loc.end.offset)
    const { sourceFile, base } = parse(text, exp.loc.start.offset)
    const [statement] = sourceFile.statements
    return { node: unwrap(statement.expression), base }
  }
  /** A value expression; one that Angular cannot parse is moved to a member of the class. */
  function value(exp, scopes) {
    const { node, base } = expressionNode(exp)
    const text = rewrite(node, base, scopes)
    return parseExpression(text) ? text : hoist(node, base, scopes, text)
  }

  const typeOfNode = (node, base) => oracle.typeAt(file, base + node.getStart(), base + node.end)

  /** Moves what a template cannot say to a method of the class. Locals of the template become its parameters. */
  function hoist(node, base, scopes, written, asHandler = false) {
    const locals = new Map()
    const visit = (one) => {
      if (ts.isIdentifier(one) && scopes.some(scope => scope.has(one.text)) && !(ts.isPropertyAccessExpression(one.parent) && one.parent.name === one)) {
        const type = typeOfNode(one, base)
        locals.set(one.text, type ? component.typeText(type) : 'unknown')
      }
      ts.forEachChild(one, visit)
    }
    visit(node)
    return component.hoist({ node, base, locals, source: source.slice(base + node.getStart(), base + node.end), written, asHandler, scopes })
  }

  const quote = (text) => {
    const value = text.replaceAll('"', '&quot;')
    return `"${value}"`
  }
  const bind = (name, text) => `[${name}]=${quote(text)}`

  // ---- classes and styles ------------------------------------------------------------------------------------------
  const isStringType = type => type && oracle.members(type).every(member => member.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.Undefined | ts.TypeFlags.Null))
  function classArguments(exp, scopes) {
    const { node, base } = expressionNode(exp)
    const text = rewrite(node, base, scopes)
    if (!parseExpression(text)) return { args: [hoist(node, base, scopes, text)], plain: false }
    if (ts.isArrayLiteralExpression(node)) {
      return { args: node.elements.map(element => tidy(s.slice(base + element.getStart(), base + element.end))), plain: false }
    }
    return { args: [text], plain: isStringType(typeOfNode(node, base)) || ts.isStringLiteralLike(node) }
  }

  // ---- attributes of one element, collected --------------------------------------------------------------------------
  const staticText = text => text.replace(/\s+/g, ' ').trim()
  const isStatic = prop => prop.type === ATTRIBUTE
  const find = (node, name, argument) => node.props.find(prop => prop.type === 7 && prop.name === name && (argument === undefined || prop.arg?.content === argument))

  /** `[name]="..."`/`name="..."` pairs of an element, split into class, style, and the rest. */
  function classAttributes(node, scopes, extra = []) {
    const fixed = node.props.find(prop => isStatic(prop) && prop.name === 'class')?.value?.content
    const bound = find(node, 'bind', 'class')
    const args = bound ? classArguments(bound.exp, scopes) : { args: [], plain: true }
    return { fixed: fixed && staticText(fixed), args: [...args.args, ...extra], plain: args.plain && args.args.length + extra.length === 1 && !extra.length }
  }
  const useCx = () => component.exposeImport('@ui', 'cx')
  function classValue({ fixed, args, plain }) {
    if (!args.length) return fixed === undefined ? undefined : `'${fixed}'`
    if (plain && !fixed) return args[0]
    if (!fixed && args.length === 1 && args[0] === 'rootClass()') return args[0]
    useCx()
    return `cx(${[...(fixed ? [`'${fixed}'`] : []), ...args].join(', ')})`
  }

  // ---- events ---------------------------------------------------------------------------------------------------------
  const isPath = node => ts.isIdentifier(node) || (ts.isPropertyAccessExpression(node) && isPath(node.expression)) || (ts.isNonNullExpression(node) && isPath(node.expression))
  function handler(exp, scopes, eventScopes = scopes) {
    if (!exp || !exp.content.trim()) return ''
    const text = source.slice(exp.loc.start.offset, exp.loc.end.offset)
    let parsed = parse(text, exp.loc.start.offset)
    const broken = parsed.sourceFile.parseDiagnostics.length > 0
    if (broken) parsed = parse(text, exp.loc.start.offset, '', '')
    const { sourceFile, base } = parsed
    const statements = sourceFile.statements
    if (statements.length > 1 || broken || !ts.isExpressionStatement(statements[0])) return statementsOf(statements, base, eventScopes, sourceFile)
    const node = unwrap(statements[0].expression)
    if (isPath(node)) {
      const type = typeOfNode(node, base)
      const count = oracle.parameterCount(type)
      const optional = type && oracle.nullable(type) ? '?.' : ''
      ctx.calling = true
      const target = rewrite(node, base, eventScopes)
      ctx.calling = false
      return `${target}${optional}(${count === 0 ? '' : '$event'})`
    }
    if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) return functionHandler(node, base, eventScopes)
    return finish(rewrite(node, base, eventScopes), node, base, eventScopes)
  }
  /** A listener that returns `false` would cancel the event in Angular. */
  function finish(text, node, base, scopes) {
    const bare = ts.isAwaitExpression(node) ? node.expression : node
    if (!parseExpression(text, true)) return hoist(node, base, scopes, text, true)
    return ts.isBinaryExpression(bare) && [K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken].includes(bare.operatorToken.kind) ? `void (${text})` : text
  }
  function functionHandler(node, base, scopes) {
    const [parameter, ...others] = node.parameters
    const simple = !others.length && (!parameter || (ts.isIdentifier(parameter.name) && !parameter.initializer))
    const statements = ts.isBlock(node.body) ? [...node.body.statements] : undefined
    const flat = !statements || statements.every(ts.isExpressionStatement)
    if (!simple || !flat) return hoist(node, base, scopes, undefined, true)
    const inner = parameter ? [...scopes, new Set([parameter.name.text])] : scopes
    const bodies = statements ? statements.map(statement => statement.expression) : [node.body]
    const written = bodies.map((body) => {
      renameParameter(body, base, parameter?.name.text)
      const text = rewrite(body, base, inner)
      return finish(text, body, base, inner)
    })
    return written.join('; ')
  }
  function renameParameter(node, base, name) {
    if (!name) return
    const visit = (one) => {
      if (ts.isIdentifier(one) && one.text === name && !(ts.isPropertyAccessExpression(one.parent) && one.parent.name === one) && !(ts.isPropertyAssignment(one.parent) && one.parent.name === one)) {
        if (ts.isShorthandPropertyAssignment(one.parent)) s.overwrite(base + one.getStart(), base + one.end, `${name}: $event`)
        else s.overwrite(base + one.getStart(), base + one.end, '$event')
      }
      ts.forEachChild(one, visit)
    }
    visit(node)
  }
  function statementsOf(statements, base, scopes, sourceFile) {
    if (statements.every(ts.isExpressionStatement)) return statements.map(statement => finish(rewrite(statement.expression, base, scopes), statement.expression, base, scopes)).join('; ')
    return hoist(sourceFile, base, scopes, undefined, true)
  }

  const DOM_MODIFIERS = new Set(['prevent', 'stop', 'self', 'capture', 'passive', 'once'])
  function eventAttribute(name, directive, scopes) {
    const modifiers = directive.modifiers.map(modifier => modifier.content ?? modifier)
    const body = handler(directive.exp, scopes)
    const before = []
    if (modifiers.includes('stop')) before.push('$event.stopPropagation()')
    if (modifiers.includes('prevent')) before.push('$event.preventDefault()')
    if (modifiers.includes('self')) report('event modifier .self')
    const keys = modifiers.filter(modifier => !DOM_MODIFIERS.has(modifier)).map(modifier => KEY_NAMES[modifier] ?? modifier)
    const phases = modifiers.filter(modifier => ['capture', 'passive', 'once'].includes(modifier))
    const event = [name, ...keys, ...phases].join('.')
    return `(${event})=${quote([...before, ...(body ? [body] : [])].join('; '))}`
  }

  // ---- two-way bindings ------------------------------------------------------------------------------------------------
  /** `{ target, signal }` of what `v-model` is bound to. */
  function modelTarget(exp, scopes) {
    const { node, base } = expressionNode(exp)
    return withBase(base, (rewriter) => {
      const signal = rewriter.signalAt(node, scopes)
      if (signal) {
        const self = signal.kind === 'prop' ? signal.name : signal.kind === 'name' ? undefined : tidy(s.slice(base + node.getStart(), base + node.end))
        if (signal.kind === 'store' || signal.kind === 'ref') {
          rewriter.visit(signal.object, scopes)
          const object = tidy(s.slice(base + signal.object.getStart(), base + signal.object.end))
          return { target: signal.kind === 'store' ? `${object}.${node.name.text}` : object, signal: true }
        }
        if (signal.kind === 'name') {
          const { bound } = signal
          component.noteBinding(bound, node.text, { inTemplate: true })
          return { target: bound.expression ?? bound.field ?? (component.setup && !bound.classMember ? `vm.${node.text}` : node.text), signal: true }
        }
        return { target: self, signal: true }
      }
      noteWrite(node, rewriter, scopes)
      return { target: rewrite(node, base, scopes), signal: false }
    })
  }
  /** `v-model="form.name"` writes below a ref, which therefore has to be a deep signal. */
  function noteWrite(node, rewriter, scopes) {
    let current = node
    while (current && (ts.isPropertyAccessExpression(current) || ts.isElementAccessExpression(current) || ts.isNonNullExpression(current))) {
      current = current.expression
      const signal = current && rewriter.signalAt(current, scopes)
      if (signal) return component.markDeep(signal, current)
    }
  }
  const setTo = ({ target, signal }, written) => (signal ? `${target}.set(${written})` : `${target} = ${written}`)

  function nativeModel(node, directive, scopes) {
    const bound = modelTarget(directive.exp, scopes)
    const modifiers = directive.modifiers.map(modifier => modifier.content ?? modifier)
    const read = bound.signal ? `${bound.target}()` : bound.target
    const type = node.props.find(prop => isStatic(prop) && prop.name === 'type')?.value?.content
    if (node.tag === 'select') return [bind('value', read), `(change)="${setTo(bound, '$any($event.target).value')}"`]
    if (type === 'checkbox') return [bind('checked', read), `(change)="${setTo(bound, '$any($event.target).checked')}"`]
    if (type === 'radio') {
      const own = node.props.find(prop => isStatic(prop) && prop.name === 'value')?.value?.content
      const boundValue = find(node, 'bind', 'value')
      const choice = own !== undefined ? `'${own}'` : value(boundValue.exp, scopes)
      return [bind('checked', `${read} === ${choice}`), `(change)="${setTo(bound, choice)}"`]
    }
    let written = '$any($event.target).value'
    if (modifiers.includes('trim')) written += '.trim()'
    if (modifiers.includes('number')) report('v-model.number on a native input')
    return [bind('value', `${read}`), `(${modifiers.includes('lazy') ? 'change' : 'input'})="${setTo(bound, written)}"`]
  }

  // ---- native elements ----------------------------------------------------------------------------------------------------
  function nativeAttributes(node, scopes, fallthrough) {
    const attrs = []
    let classDone = false
    const own = fallthrough.classes ? ['rootClass()'] : []
    const writeClass = () => {
      if (classDone) return
      classDone = true
      const list = classAttributes(node, scopes, own)
      if (list.fixed) attrs.push(`class=${quote(list.fixed)}`)
      if (list.args.length) {
        if (!list.plain) useCx()
        attrs.push(bind('class', list.plain ? list.args[0] : `cx(${list.args.join(', ')})`))
      }
    }
    for (const prop of node.props) {
      if (isStatic(prop)) {
        if (prop.name === 'class') writeClass()
        else if (prop.name === 'ref') attrs.push(`#${component.templateRef(prop.value.content, node, scopes)}`)
        else if (prop.name !== 'key') attrs.push(prop.value ? `${prop.name}=${quote(staticAttribute(prop))}` : prop.name)
        continue
      }
      switch (prop.name) {
        case 'bind': {
          if (!prop.arg) { attrs.push(...spread(prop, scopes)); break }
          const name = prop.arg.content
          if (!prop.arg.isStatic) { report('computed attribute name'); break }
          if (name === 'key') break
          if (name === 'class') { writeClass(); break }
          if (name === 'ref') { report('function ref'); break }
          attrs.push(nativeBinding(node, name, valueOf(prop, scopes)))
          break
        }
        case 'on': {
          if (!prop.arg) { report('v-on with an object'); break }
          attrs.push(eventAttribute(prop.arg.content.replace(/^vue:.*/, 'mounted'), prop, scopes))
          break
        }
        case 'model': attrs.push(...nativeModel(node, prop, scopes)); break
        case 'show': attrs.push(bind('style.display', `${value(prop.exp, scopes)} ? null : 'none'`)); break
        case 'html': component.exposeImport('@core/trusted-html', 'trustedHtml'); attrs.push(bind('innerHTML', `trustedHtml(${value(prop.exp, scopes)})`)); break
        case 'text': attrs.push(bind('textContent', value(prop.exp, scopes))); break
        case 'if': case 'else-if': case 'else': case 'for': case 'slot': break
        default: report(`directive v-${prop.name}`)
      }
    }
    if (own.length) writeClass()
    if (fallthrough.attrs) { component.importDirective('@ui', 'UiAttrs'); attrs.push(bind('uiAttrs', 'rootAttrs()')) }
    return attrs
  }
  const staticAttribute = prop => (['d', 'points', 'style', 'srcdoc'].includes(prop.name) ? staticText(prop.value.content) : prop.value.content)
  /** `:foo` alone is `:foo="foo"`. */
  function valueOf(prop, scopes) {
    if (prop.exp && prop.exp.loc.start.offset !== prop.arg.loc.start.offset) return value(prop.exp, scopes)
    return value({ loc: prop.arg.loc }, scopes)
  }
  function nativeBinding(node, name, text) {
    if (name === 'style') return bind('style', text)
    if (name === 'inner-html' || name === 'innerHTML') return bind('innerHTML', text)
    if (PROPERTIES[name] && (name !== 'value' || /^(input|textarea|select|option|progress)$/.test(node.tag))) return bind(PROPERTIES[name], text)
    if (name === 'srcObject' || name === 'src-object') return bind('srcObject', text)
    if (node.tag === 'iframe' && (name === 'src' || name === 'srcdoc')) {
      const helper = name === 'src' ? 'trustedUrl' : 'trustedHtml'
      component.exposeImport('@core/trusted-html', helper)
      return bind(name, `${helper}(${text})`)
    }
    if (node.tag === 'iframe' && FRAME_ATTRIBUTES.has(name)) report(`iframe attribute ${name} cannot be bound`)
    if (BOOLEAN_ATTRIBUTES.has(name)) return bind(`attr.${name}`, `${/\s/.test(text) ? `(${text})` : text} ? '' : null`)
    return bind(`attr.${name}`, text)
  }
  function spread(prop, scopes) {
    const text = value(prop.exp, scopes)
    component.importDirective('@ui', 'UiAttrs')
    return [bind('uiAttrs', text)]
  }

  // ---- components -----------------------------------------------------------------------------------------------------------
  const literal = text => `'${text.replaceAll('\\', '\\\\').replaceAll('\'', '\\\'')}'`

  /** `disabled="true"`: on or off, not a text the prop takes too. */
  const isSwitch = (name, text, meta) => meta.propIsBoolean(name) && ['true', 'false', '', name].includes(text)

  /** Everything given to a component, before it is known how the component is drawn. */
  function given(node, scopes, meta, fallthrough) {
    const inputs = []; const attrs = []; const outputs = []; const other = []; const spreads = []
    const add = (name, text, fixed) => {
      const prop = meta.propName(name)
      if (prop) inputs.push({ name: prop, text, fixed })
      else attrs.push({ name, text: text ?? literal(fixed) })
    }
    for (const prop of node.props) {
      if (NEEDLESS_PROPS[node.tag]?.includes(isStatic(prop) ? prop.name : prop.arg?.content)) continue
      if (isStatic(prop)) {
        if (prop.name === 'class' || prop.name === 'key') continue
        if (prop.name === 'ref') { other.push(`#${component.templateRef(prop.value.content, node, scopes, meta)}`); continue }
        if (!prop.value) add(prop.name, meta.propName(prop.name) ? 'true' : `''`)
        else add(prop.name, undefined, prop.value.content)
        continue
      }
      switch (prop.name) {
        case 'bind': {
          if (!prop.arg) { spreads.push({ exp: prop.exp, order: inputs.length }); break }
          const name = prop.arg.content
          if (name === 'class' || name === 'key') break
          if (name === 'ref') { report('function ref'); break }
          if (name === 'style') { component.exposeImport('@ui', 'styleText'); attrs.push({ name: 'style', text: `styleText(${valueOf(prop, scopes)})` }); break }
          add(name, valueOf(prop, scopes))
          break
        }
        case 'on': {
          // The form is busy until its handler is done, which an output could not tell it.
          const isFormSubmit = /^Ui(Auth)?Form$/.test(meta.className) && prop.arg?.content === 'submit'
          const text = isFormSubmit && handler(prop.exp, scopes)
          if (text && !/[;=]/.test(text)) inputs.push({ name: 'handleSubmit', text: `event => ${text.replaceAll('$event', 'event')}` })
          else outputs.push(...componentEvent(prop, scopes, meta))
          break
        }
        case 'model': outputs.push(...componentModel(prop, scopes, meta)); break
        case 'show': report('v-show on a component'); break
        case 'if': case 'else-if': case 'else': case 'for': case 'slot': break
        default: report(`directive v-${prop.name} on a component`)
      }
    }
    const classes = classValue(classAttributes(node, scopes, fallthrough.classes ? ['rootClass()'] : []))
    return { inputs, attrs, outputs, other, spreads, classes }
  }

  function componentEvent(prop, scopes, meta) {
    if (!prop.arg) { report('v-on with an object'); return [] }
    const event = prop.arg.content
    const update = /^update:(.+)$/.exec(event)
    if (update) return [{ name: `${camel(update[1])}Change`, text: handler(prop.exp, scopes), raw: undefined }]
    const declared = meta.emitName(event)
    if (declared && !prop.modifiers.length) return [{ name: outputName(declared), text: handler(prop.exp, scopes) }]
    if (/^(load|error|scroll|toggle)$/.test(event)) report(`${event} does not bubble out of <${meta.tag}>`)
    return [{ raw: eventAttribute(FOCUS_EVENTS[event] ?? event, prop, scopes) }]
  }
  function componentModel(prop, scopes) {
    const name = prop.arg ? camel(prop.arg.content) : 'modelValue'
    const bound = modelTarget(prop.exp, scopes)
    const modifiers = prop.modifiers.map(modifier => modifier.content ?? modifier)
    if (!modifiers.length && /^[\w$.!()[\]'"]+$/.test(bound.target)) return [{ raw: `[(${name})]=${quote(bound.target)}`, model: name, bound }]
    if (modifiers.length) report(`v-model with ${modifiers.join('.')} on a component`)
    return [{ raw: bind(name, bound.signal ? `${bound.target}()` : bound.target) }, { name: `${name}Change`, text: setTo(bound, '$event') }]
  }

  const objectKey = name => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : `'${name}'`)
  const attrsObject = (attrs, before = []) => `{ ${[...before, ...attrs.map(({ name, text }) => `${objectKey(name)}: ${text}`)].join(', ')} }`

  function componentAttributes(node, scopes, meta, fallthrough) {
    const { inputs, attrs, outputs, other, classes } = given(node, scopes, meta, fallthrough)
    component.noteUse(meta, { classes: classes !== undefined, attrs: attrs.length > 0 })
    const written = [...other]
    for (const { name, text, fixed } of inputs) {
      if (fixed === undefined) written.push(bind(name, text))
      else written.push(GLOBAL_ATTRIBUTES.has(name) || isSwitch(name, fixed, meta) ? bind(name, isSwitch(name, fixed, meta) ? (fixed === 'false' ? 'false' : 'true') : literal(fixed)) : `${name}=${quote(fixed)}`)
    }
    if (classes !== undefined) written.push(/^'[^']*'$/.test(classes) ? `rootClass=${quote(classes.slice(1, -1))}` : bind('rootClass', classes))
    const passed = fallthrough.attrs ? ['...rootAttrs()'] : []
    if (attrs.length) written.push(bind('rootAttrs', attrsObject(attrs, passed)))
    else if (passed.length) written.push(bind('rootAttrs', 'rootAttrs()'))
    for (const output of outputs) written.push(output.raw ?? `(${output.name})=${quote(output.text)}`)
    return written
  }

  /** `v-bind="object"` on a component, and `<component :is>`: drawn from an object of props. */
  function dynamicComponent(node, scopes, meta, fallthrough, which) {
    const { inputs, attrs, outputs, other, classes, spreads } = given(node, scopes, meta, fallthrough)
    component.importDirective('@ui', 'UiDynamic')
    const entries = []
    const spreadTexts = spreads.map(({ exp }) => `...${wrapSpread(value(exp, scopes))}`)
    entries.push(...spreadTexts)
    for (const { name, text, fixed } of inputs) entries.push(`${objectKey(name)}: ${text ?? literal(fixed)}`)
    for (const { name, text } of attrs) entries.push(`${objectKey(name)}: ${text}`)
    if (classes !== undefined) entries.push(`class: ${classes}`)
    if (fallthrough.attrs && !spreadTexts.includes('...rootAttrs()')) entries.push('...rootAttrs()')
    for (const output of outputs) entries.push(...outputEntry(output))
    const props = entries.length === 1 && entries[0].startsWith('...') ? entries[0].slice(3).replace(/^\((.*)\)$/, '$1') : `{ ${entries.join(', ')} }`
    const slots = childSlots(node, scopes, { ...meta, defaultSlot: 'template' })
    const templates = []
    const slotEntries = []
    slots.flatMap((slot) => {
      // A slot given under a condition: its template is always there, and named only while the condition holds.
      const [clause, ...others] = slot.kind === 'block' ? slot.clauses : []
      if (!clause?.children.some(child => child.kind === 'slot')) return [slot]
      const [, condition] = /^@if \((.*)\)$/s.exec(clause.header) ?? []
      if (!condition || others.length) { report('slots of a dynamic component by turns'); return [] }
      return clause.children.map(child => ({ ...child, condition }))
    }).forEach((slot) => {
      if (slot.kind !== 'slot') { templates.push(slot); return }
      const id = component.uniqueTemplateId(`${slot.name === 'default' ? 'body' : camel(slot.name)}Template`)
      templates.push({ kind: 'element', tag: 'ng-template', attrs: [`#${id}`, ...slot.lets], children: slot.children })
      slotEntries.push(`${objectKey(slot.name)}: ${slot.condition ? `${/[^\w.()]/.test(slot.condition) ? `(${slot.condition})` : slot.condition} ? ${id} : undefined` : id}`)
    })
    const written = [bind('uiDynamic', which)]
    if (entries.length) written.push(bind('uiDynamicProps', props))
    if (slotEntries.length) written.push(bind('uiDynamicSlots', `{ ${slotEntries.join(', ')} }`))
    if (other.length) report('ref on a dynamic component')
    return [...templates, { kind: 'element', tag: 'ng-container', attrs: written, children: [], selfClosing: true }]
  }
  const wrapSpread = text => (/^[\w$.()[\]'?!]+$/.test(text) ? text : `(${text})`)
  function outputEntry(output) {
    if (output.name) return [`${objectKey(`on${output.name.replace(/Change$/, '').replace(/^./, c => c.toUpperCase())}`)}: ${lambda(output.text)}`]
    if (output.model) {
      const read = output.bound.signal ? `${output.bound.target}()` : output.bound.target
      return [`${output.model}: ${read}`, `'onUpdate:${output.model}': ${lambda(setTo(output.bound, '$event'))}`]
    }
    const [, event, text] = /^\((.+?)\)="(.*)"$/s.exec(output.raw) ?? []
    if (!event || event.includes('.')) { report('event on a dynamic component'); return [] }
    return [`on${event.replace(/^./, c => c.toUpperCase())}: ${lambda(text.replaceAll('&quot;', '"'))}`]
  }
  function lambda(text) {
    if (/;/.test(text) || (/[^=!<>]=[^=>]/.test(text))) return component.lambda(text)
    return text.includes('$event') ? `event => ${text.replaceAll('$event', 'event')}` : `() => ${text}`
  }

  // ---- slots ------------------------------------------------------------------------------------------------------------------
  /** The `let-` variables of a slot's props. */
  function slotVariables(exp) {
    if (!exp) return { lets: [], names: [] }
    const text = source.slice(exp.loc.start.offset, exp.loc.end.offset)
    const { sourceFile } = parse(text, exp.loc.start.offset, '(', ') => {}')
    const [parameter] = sourceFile.statements[0].expression.parameters
    if (!parameter) return { lets: [], names: [] }
    if (ts.isIdentifier(parameter.name)) return { lets: [`let-${parameter.name.text}`], names: [parameter.name.text] }
    const lets = []; const variables = []
    for (const element of parameter.name.elements) {
      if (element.dotDotDotToken || element.initializer || !ts.isIdentifier(element.name)) { report(`slot props ${text}`); continue }
      lets.push(`let-${element.name.text}="${(element.propertyName ?? element.name).getText()}"`)
      variables.push(element.name.text)
    }
    return { lets, names: variables }
  }

  /** The children of a component as `{ kind: 'slot', name, lets, children }` for templates and plain nodes for the default content. */
  function childSlots(node, scopes, meta) {
    const direct = find(node, 'slot')
    if (direct) {
      const { lets, names: variables } = slotVariables(direct.exp)
      const name = direct.arg?.content ?? 'default'
      return [{ kind: 'slot', name, lets, children: nodesOf(node.children, [...scopes, new Set(variables)]) }]
    }
    const result = []
    const plain = []
    for (const child of node.children) {
      const slot = child.type === ELEMENT && child.tag === 'template' ? find(child, 'slot') : undefined
      if (!slot) { plain.push(child); continue }
      result.push({ child, slot })
    }
    const slots = result.map(({ child, slot }) => {
      const loop = find(child, 'for')
      const loopScope = loop ? new Set(loopNames(loop)) : undefined
      const outer = loopScope ? [...scopes, loopScope] : scopes
      const { lets, names: variables } = slotVariables(slot.exp)
      const inner = [...outer, new Set(variables)]
      const name = slot.arg?.content ?? 'default'
      const dynamic = slot.arg && !slot.arg.isStatic
      const children = nodesOf(child.children, inner)
      const entry = dynamic
        ? { kind: 'slot', name: 'dynamic', dynamicName: value({ loc: { start: { offset: slot.arg.loc.start.offset + 1 }, end: { offset: slot.arg.loc.end.offset - 1 } } }, outer), lets, children }
        : { kind: 'slot', name, lets, children }
      return wrapControl(child, scopes, [entry], outer)
    })
    const content = nodesOf(plain, scopes)
    const holds = content.some(one => one.kind !== 'comment')
    if (holds && meta.defaultSlot === 'template') slots.push([{ kind: 'slot', name: 'default', lets: [], children: content }])
    else slots.push(content)
    return mergeChains(slots.flat())
  }
  /** Slots drawn by `ng-template`s between the component's tags. */
  function slotTemplates(nodes, meta) {
    return nodes.flatMap((node) => {
      if (node.kind === 'block') return [{ ...node, clauses: node.clauses.map(clause => ({ ...clause, children: slotTemplates(clause.children, meta) })) }]
      if (node.kind !== 'slot') return [node]
      if (node.name === 'default' && !node.lets.length && meta.defaultSlot !== 'template' && !node.dynamicName) return node.children
      component.importDirective('@ui', 'UiSlot')
      return [{ kind: 'element', tag: 'ng-template', attrs: [node.dynamicName ? bind('uiSlot', node.dynamicName) : `uiSlot="${node.name}"`, ...node.lets], children: node.children }]
    })
  }

  /** `<slot>` in this component's own template. */
  function slotOutlet(node, scopes) {
    const nameAttribute = node.props.find(prop => isStatic(prop) && prop.name === 'name')?.value.content
    const boundName = find(node, 'bind', 'name')
    const props = node.props.filter(prop => prop.type === 7 && prop.name === 'bind' && prop.arg && prop.arg.content !== 'name' && prop.arg.content !== 'key')
    const spreads = node.props.filter(prop => prop.type === 7 && prop.name === 'bind' && !prop.arg)
    const fixed = node.props.filter(prop => isStatic(prop) && prop.name !== 'name')
    const fallback = nodesOf(node.children, scopes)
    const name = boundName ? undefined : nameAttribute ?? 'default'
    if (name === 'default' && component.defaultSlot === 'content') return [{ kind: 'element', tag: 'ng-content', attrs: [], children: fallback, selfClosing: !fallback.length }]
    component.usesSlots()
    component.importDirective('@angular/common', 'NgTemplateOutlet')
    const slot = name === 'default' ? 'defaultSlot()' : name ? (/^\w+$/.test(name) ? `slots().${name}` : `slots()['${name}']`) : `slots()[${valueOf(boundName, scopes)}]`
    const entries = [
      ...spreads.map(prop => `...${wrapSpread(value(prop.exp, scopes))}`),
      ...fixed.map(prop => `${objectKey(camel(prop.name))}: ${prop.value ? literal(prop.value.content) : 'true'}`),
      ...props.map((prop) => {
        const key = camel(prop.arg.content); const text = valueOf(prop, scopes)
        return key === text ? key : `${objectKey(key)}: ${text}`
      }),
    ]
    const outlet = target => ({ kind: 'element', tag: 'ng-container', attrs: [bind('ngTemplateOutlet', target), ...(entries.length ? [bind('ngTemplateOutletContext', entries.length === 1 && spreads.length ? entries[0].slice(3) : `{ ${entries.join(', ')} }`)] : [])], children: [], selfClosing: true })
    if (!fallback.length) return [outlet(slot)]
    const variable = component.uniqueTemplateId(name ? `${camel(name)}Slot` : 'slot')
    return [{ kind: 'block', clauses: [{ header: `@if (${slot}; as ${variable})`, children: [outlet(variable)] }, { header: '@else', children: fallback }] }]
  }

  // ---- control flow ------------------------------------------------------------------------------------------------------------
  function loopParts(directive) {
    const { source: from, value: item, key, index } = directive.forParseResult
    return { from, item, key, index }
  }
  function patternNames(exp) {
    if (!exp) return []
    const text = source.slice(exp.loc.start.offset, exp.loc.end.offset)
    const { sourceFile } = parse(text, exp.loc.start.offset, '(', ') => {}')
    const found = new Set()
    const visit = (name) => { if (ts.isIdentifier(name)) found.add(name.text); else name.elements.forEach(element => !ts.isOmittedExpression(element) && visit(element.name)) }
    visit(sourceFile.statements[0].expression.parameters[0].name)
    return [...found]
  }
  const loopNames = (directive) => { const { item, key, index } = loopParts(directive); return [item, key, index].flatMap(patternNames) }

  function loopBlock(node, directive, scopes, children) {
    const { from, item, key, index } = loopParts(directive)
    const { node: sourceNode, base } = expressionNode(from)
    const type = typeOfNode(sourceNode, base)
    let list = value(from, scopes)
    const inner = [...scopes, new Set(loopNames(directive))]
    const lets = []
    let variable
    const pattern = item && source.slice(item.loc.start.offset, item.loc.end.offset)
    const isObject = type && !oracle.members(oracle.isRef(type) ? oracle.valueTypeOfRef(type) : type).some(member => oracle.checker.isArrayLikeType(member) || member.flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.StringLike | ts.TypeFlags.Any) || /^(Set|Map|ReadonlySet|ReadonlyMap|Iterable|Generator|IterableIterator|MapIterator)$/.test(member.symbol?.name ?? ''))
    const isNumber = type && oracle.members(oracle.isRef(type) ? oracle.valueTypeOfRef(type) : type).every(member => member.flags & ts.TypeFlags.NumberLike)
    if (isNumber) { component.exposeImport('@core/collections', 'countTo'); list = `countTo(${list})` }
    if (item && /^[\w$]+$/.test(pattern)) variable = pattern
    else { variable = component.uniqueTemplateId('entry'); lets.push(...destructure(item, variable)) }
    let position = index ?? key
    if (isObject) {
      component.exposeImport('@core/collections', 'entriesOf')
      list = `entriesOf(${list})`
      const entry = component.uniqueTemplateId('pair')
      if (/^[\w$]+$/.test(pattern)) lets.unshift({ kind: 'let', value: `${pattern} = ${entry}[1]` })
      else report('destructured value of an object loop')
      if (key) lets.unshift({ kind: 'let', value: `${key.content} = ${entry}[0]` })
      variable = entry
      position = index
    }
    const extras = position ? `; let ${position.content} = $index` : ''
    const keyed = find(node, 'bind', 'key') ?? node.children.find(child => child.type === ELEMENT && find(child, 'bind', 'key'))?.props.find(prop => prop.type === 7 && prop.arg?.content === 'key')
    let track = keyed ? valueOf(keyed, inner) : '$index'
    for (const { value: text } of lets) {
      const [, name, path] = /^([\w$]+) = (.+)$/.exec(text)
      track = track.replace(new RegExp(`(?<![\\w$.])${name.replace('$', '\\$')}(?![\\w$])`, 'g'), path)
    }
    return { kind: 'block', clauses: [{ header: `@for (${variable} of ${list}; track ${track}${extras})`, children: [...lets, ...children] }] }
  }
  function destructure(exp, variable) {
    const text = source.slice(exp.loc.start.offset, exp.loc.end.offset)
    const { sourceFile } = parse(text, exp.loc.start.offset, '(', ') => {}')
    const lets = []
    const visit = (name, path) => {
      if (ts.isIdentifier(name)) { lets.push({ kind: 'let', value: `${name.text} = ${path}` }); return }
      name.elements.forEach((element, i) => {
        if (ts.isOmittedExpression(element)) return
        if (element.dotDotDotToken || element.initializer) report(`loop variable ${text}`)
        visit(element.name, ts.isArrayBindingPattern(name) ? `${path}[${i}]` : `${path}.${(element.propertyName ?? element.name).getText()}`)
      })
    }
    visit(sourceFile.statements[0].expression.parameters[0].name, variable)
    return lets
  }

  /** Wraps what an element became in its `v-if`/`v-for`/`:key`. The clauses of one chain are joined by `mergeChains`. */
  function wrapControl(node, scopes, nodes, innerScopes = scopes) {
    let result = nodes
    const loop = find(node, 'for')
    const keyed = !loop && node.tag !== 'template' && find(node, 'bind', 'key')
    if (loop) result = [loopBlock(node, loop, scopes, result)]
    else if (keyed) {
      const variable = component.uniqueTemplateId('key')
      const { node: keyNode } = expressionNode(keyed.exp ?? { loc: keyed.arg.loc })
      if (!ts.isLiteralExpression(keyNode)) result = [{ kind: 'block', clauses: [{ header: `@for (${variable} of [${valueOf(keyed, scopes)}]; track ${variable})`, children: result }] }]
    }
    const condition = ['if', 'else-if', 'else'].map(name => find(node, name)).find(Boolean)
    if (!condition) return result
    const header = condition.name === 'else' ? '@else' : `${condition.name === 'if' ? '@if' : '@else if'} (${value(condition.exp, scopes)})`
    return [{ kind: 'block', chain: condition.name, clauses: [{ header, children: result }] }]
  }
  function mergeChains(nodes) {
    const result = []
    let between = []
    for (const node of nodes) {
      if (node.kind === 'block' && node.chain && node.chain !== 'if') {
        const last = result.at(-1)
        if (between.length) { node.clauses[0].children.unshift(...between); between = [] }
        last.clauses.push(...node.clauses)
        continue
      }
      if (node.kind === 'comment' && result.at(-1)?.chain) { between.push(node); continue }
      result.push(...between, node)
      between = []
    }
    return [...result, ...between]
  }

  // ---- nodes --------------------------------------------------------------------------------------------------------------------
  const escapeText = text => text.replace(/[{}@]/g, c => ({ '{': '&#123;', '}': '&#125;', '@': '&#64;' })[c]).replace(/\u00A0/g, '&nbsp;')
  const NO_FALLTHROUGH = { classes: false, attrs: false }

  function nodesOf(children, scopes, fallthrough = NO_FALLTHROUGH) {
    const kept = condense(children)
    const result = []
    kept.forEach((child) => {
      if (child.type === TEXT) result.push({ kind: 'text', value: child.blank ? '&ngsp;' : escapeText(child.text), blank: child.blank })
      else if (child.type === COMMENT) result.push({ kind: 'comment', value: child.content })
      else if (child.type === INTERPOLATION) result.push({ kind: 'text', value: `{{ ${value(child.content, scopes)} }}` })
      else if (child.type === ELEMENT) result.push(...element(child, scopes, fallthrough))
    })
    // A lone space next to text or `{{ }}` is part of their text node; only between two elements must it be spelled out.
    result.forEach((node, i) => {
      if (node.blank && [result[i - 1], result[i + 1]].some(other => other?.kind === 'text' && !other.blank)) node.value = ' '
    })
    return mergeChains(result)
  }
  /** Vue's own whitespace rules (`condense`). */
  function condense(children) {
    const kept = []
    const real = children.filter(child => child.type !== COMMENT)
    for (const child of children) {
      if (child.type !== TEXT) { kept.push(child); continue }
      const raw = source.slice(child.loc.start.offset, child.loc.end.offset)
      if (/\S/.test(raw.replace(/\u00A0/g, 'x'))) { kept.push({ type: TEXT, text: raw.replace(/[\t\r\n\f ]+/g, ' '), loc: child.loc }); continue }
      const i = real.indexOf(child)
      const previous = real[i - 1]; const next = real[i + 1]
      if (!previous || !next || (previous.type === ELEMENT && next.type === ELEMENT && /[\r\n]/.test(raw))) continue
      kept.push({ type: TEXT, text: ' ', blank: true, loc: child.loc })
    }
    return kept
  }

  function element(node, scopes, fallthrough) {
    const loop = find(node, 'for')
    const inner = loop ? [...scopes, new Set(loopNames(loop))] : scopes
    const before = asides.length
    const given = node.props.find(prop => prop.type === 7 && prop.name === 'bind' && !prop.arg && isAttrsObject(prop.exp.content.trim()))
    const drawn = given
      ? drawElement({ ...node, props: node.props.filter(prop => prop !== given) }, inner, { classes: component.takes.classes, attrs: component.takes.attrs })
      : drawElement(node, inner, fallthrough)
    const lifted = asides.splice(before)
    if (lifted.length && !drawn.some(one => one.kind === 'text')) drawn.unshift({ kind: 'comment', value: lifted.join('\n') })
    return wrapControl(node, scopes, drawn, inner)
  }

  const isAttrsObject = text => text === '$attrs' || component.bindings.get(text)?.kind === 'attrs'

  /** The whole template. A single root element takes the class and attributes the component was given. */
  function root(ast) {
    const drawn = ast.children.filter(child => child.type === ELEMENT || (child.type === TEXT && child.content.trim()) || child.type === INTERPOLATION)
    const chained = drawn.filter(child => child.type !== ELEMENT || !(find(child, 'else') || find(child, 'else-if')))
    const falls = component.fallsThrough && chained.length === 1 && !(chained[0].type === ELEMENT && find(chained[0], 'for'))
    atRoot = falls
    return nodesOf(ast.children, [], falls ? component.takes : NO_FALLTHROUGH)
  }
  let atRoot = false

  function drawElement(node, scopes, fallthrough) {
    if (node.tag === 'template') {
      const single = node.children.filter(child => child.type === ELEMENT && !(find(child, 'else') || find(child, 'else-if'))).length === 1
      return nodesOf(node.children, scopes, single ? fallthrough : NO_FALLTHROUGH)
    }
    if (node.tag === 'slot') return slotOutlet(node, scopes)
    const piece = component.reusable.get(node.tag)
    if (piece) return reusablePiece(node, scopes, piece)
    const special = SPECIAL[node.tag] ?? SPECIAL[camel(node.tag).replace(/^./, c => c.toUpperCase())]
    if (special) return special(node, scopes, fallthrough)
    const meta = catalogue.component(node.tag, relFile, component.explicitComponents)
    if (meta) return drawComponent(node, scopes, meta, fallthrough)
    if (/^[A-Z]/.test(node.tag) || (node.tag.includes('-') && !node.tag.startsWith('ion-'))) { report(`unknown component <${node.tag}>`) }
    return [{ kind: 'element', tag: node.tag, attrs: nativeAttributes(node, scopes, fallthrough), children: VOID.has(node.tag) ? [] : nodesOf(node.children, scopes), isVoid: VOID.has(node.tag), selfClosing: false }]
  }

  function reusablePiece(node, scopes, { id, defines }) {
    if (defines) {
      const direct = find(node, 'slot')
      const { lets, names: variables } = slotVariables(direct?.exp)
      return [{ kind: 'element', tag: 'ng-template', attrs: [`#${id}`, ...lets], children: nodesOf(node.children, [...scopes, new Set(variables)]) }]
    }
    component.importDirective('@angular/common', 'NgTemplateOutlet')
    const given = node.props.filter(prop => prop.type === 7 && prop.name === 'bind' && prop.arg).map(prop => `${camel(prop.arg.content)}: ${valueOf(prop, scopes)}`)
    const fixed = node.props.filter(isStatic).map(prop => `${camel(prop.name)}: ${prop.value ? literal(prop.value.content) : 'true'}`)
    const context = [...fixed, ...given]
    return [{ kind: 'element', tag: 'ng-container', attrs: [bind('ngTemplateOutlet', id), ...(context.length ? [bind('ngTemplateOutletContext', `{ ${context.join(', ')} }`)] : [])], children: [], selfClosing: true }]
  }

  function drawComponent(node, scopes, meta, fallthrough) {
    if (fallthrough !== NO_FALLTHROUGH && atRoot) component.noteRoot(meta)
    const objects = node.props.filter(prop => prop.type === 7 && prop.name === 'bind' && !prop.arg)
    if (objects.length) {
      const own = objects.length === 1 && component.expandProps(objects[0].exp.content.trim(), meta, node)
      if (own) {
        node = { ...node, props: node.props.filter(prop => prop !== objects[0]) }
        const drawn = drawComponent(node, scopes, meta, fallthrough)
        const target = drawn.find(one => one.kind === 'element' && one.tag === meta.selector)
        target?.attrs.unshift(...own.map(name => bind(name, `${name}()`)))
        return drawn
      }
      component.exposeComponent(meta)
      return dynamicComponent(node, scopes, meta, fallthrough, meta.className)
    }
    component.importComponent(meta)
    const slots = slotTemplates(childSlots(node, scopes, meta), meta)
    const drawn = { kind: 'element', tag: meta.selector, attrs: componentAttributes(node, scopes, meta, fallthrough), children: slots, selfClosing: !slots.length }
    return meta.lazy ? [deferred(node, drawn)] : [drawn]
  }

  /** `<LazyX>` is its own chunk; `hydrate-on-*` says when its HTML from the server comes alive. */
  function deferred(node, drawn) {
    const trigger = node.props.map((prop) => {
      const name = isStatic(prop) ? prop.name : prop.arg?.content
      return { 'hydrate-on-visible': 'viewport', 'hydrate-on-idle': 'idle', 'hydrate-on-interaction': 'interaction', 'hydrate-never': 'never', 'hydrate-after': 'timer(1ms)' }[name]
    }).find(Boolean) ?? 'immediate'
    drawn.attrs = drawn.attrs.filter(attr => !/hydrate(On|-on|Never|-never|After|-after)/.test(attr))
    return { kind: 'block', clauses: [{ header: `@defer (on immediate; hydrate ${trigger === 'never' ? 'never' : `on ${trigger}`})`, children: [drawn] }] }
  }

  const link = localised => (node, scopes, fallthrough) => {
    const direct = find(node, 'slot')
    if (direct || node.props.some(prop => prop.name === 'custom')) report('NuxtLink with a slot of its own')
    const to = node.props.find(prop => (isStatic(prop) ? prop.name : prop.arg?.content) === 'to' || (isStatic(prop) ? prop.name : prop.arg?.content) === 'href')
    const rest = { ...node, tag: 'a', props: node.props.filter(prop => prop !== to && !/^(no-prefetch|prefetch|prefetch-on|prefetchOn|no-rel|external|replace|target|rel|active-class|exact-active-class|aria-current-value|noRel)$/.test(isStatic(prop) ? prop.name : prop.arg?.content ?? '')) }
    component.importDirective('@ui', 'LinkTo')
    const attrs = []
    let target = to ? (isStatic(to) ? literal(to.value.content) : valueOf(to, scopes)) : 'undefined'
    if (localised) target = `${component.exposeField('localePath', '@core/i18n', 'useLocalePath')}(${target})`
    attrs.push(bind('uiLinkTo', target))
    for (const prop of node.props) {
      const name = isStatic(prop) ? prop.name : prop.arg?.content
      if (/^(no-rel|noRel|external|replace)$/.test(name)) attrs.push(bind(camel(name), isStatic(prop) ? 'true' : valueOf(prop, scopes)))
      else if (name === 'target' || name === 'rel') attrs.push(isStatic(prop) ? `${name}="${prop.value.content}"` : bind(name, valueOf(prop, scopes)))
      else if (/active-class|aria-current-value/.test(name ?? '')) report(`NuxtLink ${name}`)
    }
    return [{ kind: 'element', tag: 'a', attrs: [...attrs, ...nativeAttributes(rest, scopes, fallthrough)], children: nodesOf(node.children, scopes) }]
  }

  const SPECIAL = {
    NuxtLink: link(false),
    RouterLink: link(false),
    NuxtLinkLocale: link(true),
    ClientOnly(node, scopes, fallthrough) {
      const mounted = component.exposeField('mounted', '@core/lifecycle', 'useMounted')
      const fallback = node.children.find(child => child.type === ELEMENT && child.tag === 'template' && find(child, 'slot', 'fallback'))
      const content = node.children.flatMap(child => (child === fallback ? [] : child.type === ELEMENT && child.tag === 'template' && find(child, 'slot') ? child.children : [child]))
      const clauses = [{ header: `@if (${mounted}())`, children: nodesOf(content, scopes, fallthrough) }]
      const other = fallback ? nodesOf(fallback.children, scopes, fallthrough) : []
      if (other.length) clauses.push({ header: '@else', children: other })
      return [{ kind: 'block', clauses }]
    },
    Component(node, scopes, fallthrough) {
      const is = find(node, 'bind', 'is')
      const rest = { ...node, props: node.props.filter(prop => prop !== is) }
      const { node: isNode, base } = expressionNode(is.exp)
      const type = typeOfNode(isNode, base)
      const parts = oracle.members(oracle.isRef(type) ? oracle.valueTypeOfRef(type) : type)
      const text = value(is.exp, scopes)
      if (parts.every(part => part.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.Undefined))) {
        const meta = catalogue.primitive()
        component.importComponent(meta)
        const attrs = [bind('as', text), ...componentAttributes(rest, scopes, meta, fallthrough)]
        return [{ kind: 'element', tag: 'ui-primitive', attrs, children: nodesOf(node.children, scopes) }]
      }
      return dynamicComponent(rest, scopes, catalogue.anyComponent(), fallthrough, text)
    },
  }
  SPECIAL.component = SPECIAL.Component

  return { root }
}
