// What is known of every component a template can name: its class, selector, props, events and slots in the new project.
import { existsSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { camel, kebab, pascal } from './names.mjs'
import { createMacroReader } from './macros.mjs'
import { JS_GLOBALS } from './rewrite.mjs'

/** Components of Vue, Nuxt and its modules, and what stands for them. */
const FRAMEWORK = {
  NuxtImg: { className: 'UiImage', selector: 'ui-image', importPath: '@ui', props: 'src alt width height fit format quality densities sizes placeholder preload provider modifiers preset loading decoding fetchpriority background position'.split(' ') },
  NuxtPicture: { className: 'UiPicture', selector: 'ui-picture', importPath: '@ui', props: 'src alt width height fit format quality densities sizes placeholder preload provider modifiers preset legacyFormat imgAttrs loading decoding fetchpriority'.split(' ') },
  I18nT: { className: 'TranslatedText', selector: 'app-translated-text', importPath: '@core/translated-text', props: ['keypath', 'tag', 'plural', 'scope', 'i18n'] },
  NuxtTime: { className: 'TimeText', selector: 'app-time-text', importPath: '@core/time-text', props: 'datetime locale dateStyle timeStyle relative title day month year hour minute second weekday timeZone hour12 numeric'.split(' ') },
  Transition: { className: 'UiTransition', selector: 'ui-transition', importPath: '@core/transition', props: 'name mode appear css duration enterActiveClass enterFromClass enterToClass leaveActiveClass leaveFromClass leaveToClass'.split(' '), emits: ['after-leave', 'after-enter', 'before-enter', 'before-leave', 'enter', 'leave'] },
  TransitionGroup: { className: 'UiTransitionGroup', selector: 'ui-transition-group', importPath: '@core/transition', props: 'name tag appear css enterActiveClass enterFromClass enterToClass leaveActiveClass leaveFromClass leaveToClass moveClass'.split(' ') },
  Suspense: { className: 'UiSuspense', selector: 'ui-suspense', importPath: '@core/suspense', props: ['timeout'], defaultSlot: 'template', emits: ['resolve', 'pending', 'fallback'] },
  NuxtErrorBoundary: { className: 'ErrorBoundary', selector: 'app-error-boundary', importPath: '@core/error-boundary', props: [], defaultSlot: 'template', emits: ['error'] },
  NuxtLayout: { className: 'LayoutOutlet', selector: 'app-layout-outlet', importPath: '@core/routing/layout-outlet', props: ['name', 'fallback'] },
  NuxtPage: { className: 'PageOutlet', selector: 'app-page-outlet', importPath: '@core/routing/page-outlet', props: ['pageKey', 'keepalive', 'transition', 'route'] },
  NuxtAnnouncer: { className: 'AnnouncerText', selector: 'app-announcer', importPath: '@core/routing/route-announcer', props: ['politeness'] },
  Markdown: { className: 'UiMarkdown', selector: 'ui-markdown', importPath: '@ui', props: ['value', 'streaming'] },
  NuxtRouteAnnouncer: { className: 'RouteAnnouncer', selector: 'app-route-announcer', importPath: '@core/routing/route-announcer', props: ['politeness', 'atomic'] },
}

/** Components of the application that only wrap one of the library, which does here what they added. */
const WRAPPERS = { UForm: 'Form', UAuthForm: 'AuthForm' }
export const WRAPPER_FILES = Object.keys(WRAPPERS).map(name => `app/components/${name}.vue`)

/** Props that only repeat what the component here always does. */
export const NEEDLESS_PROPS = {
  UDashboardGroup: ['unit', 'persistent'],
  UDashboardSidebar: ['toggle'],
  Suspense: ['suspensible'],
  UNavigationMenu: ['disableHoverTrigger', 'disablePointerLeaveClose', 'collapsible', 'type'],
  UCommandPalette: ['ignoreFilter'],
  UFileUpload: ['preview'],
  UInputDate: ['hourCycle'],
  UColorPicker: ['format'],
}

export function createCatalogue(tools, env) {
  const { ts, sfc } = tools
  const { original, oracle, names } = env
  const descriptions = new Map()
  /** By source file: what callers hand to a component beyond its props, and which component each one's root is. */
  const uses = new Map()
  const rootEdges = new Map()

  function describe(file) {
    let known = descriptions.get(file)
    if (known) return known
    const path = join(original, file).replaceAll('\\', '/')
    const source = readFileSync(path, 'utf8')
    const { descriptor } = sfc.parse(source, { filename: path, templateParseOptions: { comments: true } })
    const setup = descriptor.scriptSetup
    const text = setup ? source.slice(0, setup.loc.start.offset).replace(/[^\n]/g, ' ') + setup.content : ''
    const sourceFile = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const statements = [...sourceFile.statements]
    const issues = []
    const reader = createMacroReader({ ts, oracle, file: path, sourceFile, statements, report: issue => issues.push(issue) })
    const found = { props: [], emits: [], models: [], options: {}, propsCall: undefined, emitsCall: undefined, issues }
    const visitCall = (call, defaults) => {
      const name = call.expression.getText(sourceFile)
      if (name === 'withDefaults') return visitCall(call.arguments[0], call.arguments[1])
      if (name === 'defineProps') { found.props = reader.props(call, defaults); found.propsCall = call }
      if (name === 'defineEmits') { found.emits = reader.emits(call); found.emitsCall = call }
      if (name === 'defineModel') found.models.push({ ...reader.model(call), call })
      if (name === 'defineOptions') for (const property of call.arguments[0].properties) found.options[reader.keyOf(property.name)] = property.initializer?.getText(sourceFile)
    }
    for (const statement of statements) {
      const calls = ts.isExpressionStatement(statement) ? [statement.expression] : ts.isVariableStatement(statement) ? statement.declarationList.declarations.map(d => d.initializer) : []
      for (const call of calls) if (call && ts.isCallExpression(call)) visitCall(call)
    }
    // `const { a = 1 } = defineProps<...>()` gives defaults too.
    for (const statement of statements.filter(ts.isVariableStatement)) {
      for (const d of statement.declarationList.declarations) {
        if (!d.initializer || !ts.isObjectBindingPattern(d.name) || !/^(withDefaults|defineProps)\b/.test(d.initializer.getText(sourceFile))) continue
        for (const element of d.name.elements) {
          const prop = found.props.find(one => one.name === (element.propertyName ?? element.name).getText(sourceFile))
          if (prop && element.initializer) prop.destructuredDefault = element.initializer
        }
      }
    }
    known = { file, path, source, descriptor, sourceFile, statements, reader, ...found, ...slotUse(descriptor.template?.ast) }
    descriptions.set(file, known)
    return known
  }

  /** Whether the default slot is one plain `<slot />` that is always drawn, so that `<ng-content>` can stand for it. */
  function slotUse(ast) {
    const slots = []
    let asksForDefault = false
    const visit = (node, conditional) => {
      if (node.type === 1) {
        const within = conditional || node.props.some(prop => prop.type === 7 && ['if', 'else-if', 'else', 'for', 'slot'].includes(prop.name)) || /^(ClientOnly|Suspense|NuxtErrorBoundary|component|Transition|Component)$/.test(node.tag)
        if (node.tag === 'slot') slots.push({ name: node.props.find(prop => prop.type === 6 && prop.name === 'name')?.value.content ?? (node.props.some(prop => prop.type === 7 && prop.arg?.content === 'name') ? undefined : 'default'), conditional: within, scoped: node.props.some(prop => !(prop.type === 6 && prop.name === 'name') && !(prop.type === 7 && ['if', 'else', 'else-if'].includes(prop.name))) })
        for (const prop of node.props) if (prop.type === 7 && /\$slots\.default|\$slots\b(?![.[])/.test(prop.exp?.content ?? '')) asksForDefault = true
        node.children.forEach(child => visit(child, within))
      }
      else if (node.type === 0) node.children.forEach(child => visit(child, false))
    }
    if (ast) visit(ast, false)
    const own = slots.filter(slot => slot.name === 'default')
    const content = own.length <= 1 && !asksForDefault && own.every(slot => !slot.conditional && !slot.scoped)
    return { slots, defaultSlot: content ? 'content' : 'template' }
  }

  // ---- the UI library ---------------------------------------------------------------------------------------------
  const libraries = new Map()
  function libraryComponent(name) {
    let known = libraries.get(name)
    if (known) return known
    const path = join(original, 'node_modules/@nuxt/ui/dist/runtime/components', `${name}.vue`)
    if (!existsSync(path)) return undefined
    const text = readFileSync(path, 'utf8')
    const block = (start) => {
      const from = text.indexOf(start)
      if (from < 0) return ''
      let depth = 0
      for (let i = from + start.length - 1; i < text.length; i++) {
        if ('({['.includes(text[i])) depth++
        else if (')}]'.includes(text[i]) && --depth === 0) return text.slice(from + start.length, i)
      }
      return ''
    }
    const props = new Map([...block('defineProps(').matchAll(/^ {2}(\w+): \{([^\n]*)/gm)].map(([, prop, rest]) => [prop, { boolean: /type: (Boolean|\[Boolean)/.test(rest) }]))
    const emits = [...block('defineEmits(').matchAll(/["']([\w:-]+)["']/g)].map(([, event]) => event)
    const models = [...text.matchAll(/defineModel\((?:"(\w+)")?/g)].map(([, model]) => model ?? 'modelValue')
    models.forEach(model => props.set(model, { boolean: model === 'open' }))
    libraries.set(name, known = { props, emits })
    return known
  }

  function metaOf({ tag, className, selector, importPath, props, booleans = new Set(), emits = [], defaultSlot = 'content', file, lazy = false }) {
    const declared = new Set(props)
    return {
      tag, className, selector, importPath, defaultSlot, file, lazy,
      propName: (name) => { const wanted = camel(name); return declared.has(wanted) ? wanted : undefined },
      propIsBoolean: name => booleans.has(name),
      emitName: event => emits.find(one => camel(one) === camel(event)),
      props: declared,
    }
  }

  function appComponent(file, tag, lazy) {
    const about = describe(file)
    const className = classNameOf(file)
    return metaOf({
      tag, className, selector: `app-${kebab(className)}`, importPath: file, file, lazy, defaultSlot: about.defaultSlot,
      props: [...about.props.map(prop => prop.name), ...about.models.map(model => model.name)],
      booleans: new Set([...about.props.filter(prop => prop.boolean).map(prop => prop.name), ...about.models.filter(model => model.typeNode?.getText(about.sourceFile) === 'boolean').map(model => model.name)]),
      emits: about.emits.map(emit => emit.event),
    })
  }
  function classNameOf(file) {
    const known = names.nameOfFile.get(file)
    if (known) return JS_GLOBALS.has(known) ? `${known}View` : known
    const parts = file.replace(/^app\//, '').replace(/\.vue$/, '').split('/')
    const [area] = parts
    if (area === 'pages') return `${pascal(parts.slice(1).map(part => part.replace(/[[\].]/g, '')).filter((part, i, all) => part !== 'index' || all.length === 1).join('-')) || 'Index'}Page`
    if (area === 'layouts') return `${pascal(parts.at(-1))}Layout`
    if (file === 'app/app.vue') return 'App'
    if (file === 'app/error.vue') return 'ErrorPage'
    return pascal(parts.slice(1).join('-'))
  }

  /** `explicit` are the components a file imports itself, by local name. */
  function component(tag, fromFile, explicit = new Map()) {
    const name = /[A-Z]/.test(tag[0]) ? tag : pascalTag(tag)
    if (FRAMEWORK[name] && !explicit.has(name)) {
      const { props, emits, ...rest } = FRAMEWORK[name]
      return metaOf({ tag, ...rest, props, emits })
    }
    const own = explicit.get(name)
    if (own && !WRAPPER_FILES.includes(own)) return appComponent(own, tag, false)
    const lazy = name.startsWith('Lazy') && names.components.has(name)
    const from = names.components.get(name)
    if (!from) return undefined
    const wrapped = WRAPPERS[name.replace(/^Lazy/, '')]
    if (names.isOwn(from) && !wrapped) return appComponent(from, tag, lazy)
    const library = wrapped ? [from, wrapped] : /@nuxt\/ui\/dist\/runtime\/components\/((?:[\w-]+\/)?\w+)\.vue$/.exec(from)
    if (!library) return undefined
    const about = libraryComponent(library[1])
    if (!about) return undefined
    const base = library[1].split('/').at(-1)
    return metaOf({
      tag, className: `Ui${base}`, selector: `ui-${kebab(base)}`, importPath: '@ui', props: about.props.keys(), lazy,
      booleans: new Set([...about.props].filter(([, { boolean }]) => boolean).map(([prop]) => prop)), emits: about.emits,
    })
  }
  const pascalTag = tag => tag.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('')
  const primitive = () => metaOf({ tag: 'component', className: 'UiPrimitive', selector: 'ui-primitive', importPath: '@ui', props: [] })
  /** A component known only at run time: every attribute is one of its props, and the directive sorts them. */
  const anyComponent = () => ({ tag: 'component', className: undefined, propName: camelUnlessAttribute, propIsBoolean: () => false, emitName: event => event, defaultSlot: 'template', props: new Set() })
  const camelUnlessAttribute = name => (/^(aria|data)-/.test(name) ? undefined : camel(name))

  // ---- what falls through ----------------------------------------------------------------------------------------------
  function noteUse(file, { classes, attrs }) {
    if (!file) return
    const known = uses.get(file) ?? { classes: false, attrs: false }
    uses.set(file, { classes: known.classes || classes, attrs: known.attrs || attrs })
  }
  const noteRoot = (parent, child) => { if (child) rootEdges.set(parent, new Set([...(rootEdges.get(parent) ?? []), child])) }
  /** A component whose root is another component hands on what it was given. */
  function settleUses() {
    for (let changed = true; changed;) {
      changed = false
      for (const [parent, children] of rootEdges) {
        const given = uses.get(parent)
        if (!given) continue
        for (const child of children) {
          const before = uses.get(child)
          noteUse(child, given)
          const after = uses.get(child)
          if (before?.classes !== after.classes || before?.attrs !== after.attrs) changed = true
        }
      }
    }
  }
  const taken = file => uses.get(file) ?? { classes: false, attrs: false }

  return { describe, component, classNameOf, primitive, anyComponent, noteUse, noteRoot, settleUses, taken, posix }
}
