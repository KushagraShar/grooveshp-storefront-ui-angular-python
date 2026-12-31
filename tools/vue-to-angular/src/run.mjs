// Turned the original's pages, components, composables and stores into Angular code, once, at the start of the migration. What it
// wrote was finished by hand since (library imports, for one, now name the component's own file), so run it only into an empty
// folder, to compare.
//
// node src/run.mjs <original project> <frontend/src/app> [--only regex] [--dry] [--show]
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { WRAPPER_FILES, createCatalogue } from './catalogue.mjs'
import { convertComponent } from './component.mjs'
import { convertModule } from './module.mjs'
import { camel, createNames, targetPath } from './names.mjs'
import { arrowsForThis } from './nested-functions.mjs'
import { createOracle } from './oracle.mjs'
import { createPageTable } from './page-table.mjs'
import { createTypedProgram, loadToolchain } from './toolchain.mjs'

const [originalArgument, targetArgument, ...flags] = process.argv.slice(2)
const original = resolve(originalArgument).replaceAll('\\', '/')
const target = resolve(targetArgument)
const option = name => (flags.includes(name) ? flags[flags.indexOf(name) + 1] : undefined)
const only = option('--only') && new RegExp(option('--only'))
const dry = flags.includes('--dry')
const show = flags.includes('--show')

const frontend = fileURLToPath(new URL('../../../frontend/', import.meta.url))
const require = createRequire(join(frontend, 'package.json'))
const { parseTemplate } = await import(pathToFileURL(join(dirname(require.resolve('@angular/compiler/package.json')), 'fesm2022/compiler.mjs')).href)
const prettier = require('prettier')
const prettierOptions = JSON.parse(readFileSync(join(frontend, '.prettierrc.json'), 'utf8'))
delete prettierOptions.overrides

const started = Date.now()
const log = text => console.error(`${((Date.now() - started) / 1000).toFixed(1)}s ${text}`)
const tools = loadToolchain(original)
const typed = createTypedProgram(tools, original)
const { ts } = tools
const oracle = createOracle(tools, typed)
const names = createNames(original)
log('program ready')

// ---- refs whose value is written to below its top: they become deep signals --------------------------------------------
const deepRefs = new Set()
const unresolvedDeep = new Set()
const isRefCall = node => node && ts.isCallExpression(node) && /^(ref|shallowRef|useState)$/.test(node.expression.getText())
const keyOf = (file, name) => `${file.replaceAll('\\', '/')}#${name}`
function noteDeep(file, name, nameNode) {
  const [node] = nameNode ? oracle.nodesOf(file, nameNode.getStart(), nameNode.end) : []
  let symbol = node && typed.checker.getSymbolAtLocation(ts.isPropertyAccessExpression(node) ? node.name : node)
  const seen = new Set()
  while (symbol && !seen.has(symbol)) {
    seen.add(symbol)
    if (symbol.flags & ts.SymbolFlags.Alias) { symbol = typed.checker.getAliasedSymbol(symbol); continue }
    const d = symbol.valueDeclaration ?? symbol.declarations?.[0]
    if (!d) break
    if (ts.isVariableDeclaration(d) || ts.isPropertyAssignment(d)) {
      if (isRefCall(d.initializer)) { deepRefs.add(keyOf(d.getSourceFile().fileName, d.name.getText())); return }
      if (d.initializer && ts.isIdentifier(d.initializer)) { symbol = typed.checker.getSymbolAtLocation(d.initializer); continue }
      break
    }
    if (ts.isBindingElement(d)) { symbol = typed.checker.getTypeAtLocation(d.parent).getProperty((d.propertyName ?? d.name).getText()); continue }
    if (ts.isShorthandPropertyAssignment(d)) { symbol = typed.checker.getShorthandAssignmentValueSymbol(d); continue }
    break
  }
  unresolvedDeep.add(keyOf(file, name))
}
const isDeep = (file, call) => {
  const { parent } = call
  const name = ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent) ? parent.name.getText() : undefined
  return name !== undefined && deepRefs.has(keyOf(file, name))
}

const parseExpression = (text, isAction = false) => {
  const quoted = text.replaceAll('"', '&quot;')
  return !parseTemplate(`<p ${isAction ? '(x)' : '[x]'}="${quoted}"></p>`, 'check.html').errors?.length
}
// Functions that call Vue's `provide`, themselves or through another: their caller holds the values for its children.
const providers = new Set(['provide'])
/** Those that listen for the failures inside their caller. */
const captures = new Set(['onErrorCaptured'])
{
  const functions = []
  for (const file of typed.fileNames.filter(name => /\/app\/(composables|utils)\//.test(name) && name.endsWith('.ts'))) {
    const text = readFileSync(file, 'utf8')
    for (const part of text.split(/^(?=export )/m)) {
      const [, name] = /^export (?:async )?(?:function|const) (\w+)/.exec(part) ?? []
      if (name) functions.push({ name, calls: new Set([...part.matchAll(/\b(\w+)\(/g)].map(([, called]) => called).filter(called => called !== name)) })
    }
  }
  for (const known of [providers, captures]) {
    for (let grew = true; grew;) {
      grew = false
      for (const { name, calls } of functions) if (!known.has(name) && [...calls].some(called => known.has(called))) { known.add(name); grew = true }
    }
  }
}

const env = { providers, captures, original, typed, oracle, names, noteDeep, isDeep, parseExpression }
env.catalogue = createCatalogue(tools, env)

const relative = file => file.replaceAll('\\', '/').slice(original.length + 1)
const sources = [...new Set(typed.fileNames.map(relative))].filter(file => /^(app|shared)\/.*\.(vue|ts)$/.test(file) && !file.endsWith('.d.ts') && file !== 'app/app.config.ts' && !WRAPPER_FILES.includes(file)).sort()
const isComponent = file => file.endsWith('.vue')

function convertAll(list) {
  const results = new Map()
  for (const file of list) {
    try { results.set(file, isComponent(file) ? convertComponent(tools, env, file) : convertModule(tools, env, file)) }
    catch (error) { results.set(file, { files: {}, issues: [`FAILED ${error.stack.split('\n').slice(0, 3).join(' ')}`] }) }
  }
  return results
}

// The first pass learns which refs are deep and what falls through to whom; the second writes.
const quick = flags.includes('--quick')
convertAll(quick && only ? sources.filter(file => only.test(file)) : sources)
env.catalogue.settleUses()
log('first pass done')
const chosen = only ? sources.filter(file => only.test(file)) : sources
const results = convertAll(chosen)
const pageFiles = sources.filter(file => /^app\/pages\/.*\.vue$/.test(file))
if (!only) results.set('app/pages', { files: { 'pages/page-table.ts': createPageTable(tools, original, pageFiles, env.catalogue.classNameOf) }, issues: [] })
if (!only) results.set('app/blocks', { files: { 'blocks/block-table.ts': blockTable(sources.filter(file => file.endsWith('.block.ts'))) }, issues: [] })
log('second pass done')

/** Every block definition, which Vite's glob import gathered. */
function blockTable(files) {
  const blocks = files.map(file => ({ path: `./${targetPath(file).replace(/^blocks\//, '')}`, name: `${camel(targetPath(file).split('/').at(-1).replace(/\.block$/, ''))}Block` }))
  return [
    `import type { BlockDefinition } from '@shared/builder/block';`,
    ...blocks.map(({ path, name }) => `import ${name} from '${path}';`), '',
    '/** The blocks of the page editor, each in a file of its own. */',
    `export const BLOCKS: readonly BlockDefinition[] = [${blocks.map(({ name }) => name).join(', ')}];`, '',
  ].join('\n')
}

// What the code imports as data comes along as it is.
const dataFiles = ['app/builder', 'shared/builder']
  .flatMap(folder => readdirSync(join(original, folder), { recursive: true }).map(file => `${folder}/${file.replaceAll('\\', '/')}`))
  .filter(file => file.endsWith('.json'))
for (const file of dry || only ? [] : dataFiles) {
  const out = join(target, `${targetPath(file)}.json`)
  mkdirSync(dirname(out), { recursive: true })
  copyFileSync(join(original, file), out)
}

const skipList = fileURLToPath(new URL('../hand-ported.json', import.meta.url))
const handPorted = new Set(existsSync(skipList) ? JSON.parse(readFileSync(skipList, 'utf8')) : [])
const issues = []
let written = 0
for (const [source, { files, issues: found }] of results) {
  for (const issue of new Set(found)) issues.push(`${source}\t${issue}`)
  for (const [path, content] of Object.entries(files)) {
    if (handPorted.has(path)) continue
    let text = path.endsWith('.ts') ? arrowsForThis(tools, content.replaceAll('useI18n(/* global */)', 'useI18n()')) : content
    // Templates come formatted from print.mjs, which knows where a space would show.
    try { if (!path.endsWith('.html')) text = await prettier.format(text, { ...prettierOptions, parser: path.endsWith('.css') ? 'css' : 'typescript' }) }
    catch (error) { issues.push(`${source}\tFORMAT ${path}: ${error.message.split('\n')[0]}`) }
    if (show) console.log(`\n===== ${path}\n${text}`)
    if (dry) continue
    const out = join(target, path)
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, text)
    written++
  }
}
log(`${results.size} sources, ${written} files written, ${deepRefs.size} deep refs, ${unresolvedDeep.size} deep writes to something else`)
if (option('--issues')) writeFileSync(option('--issues'), `${issues.sort().join('\n')}\n\nDEEP WRITES NOT RESOLVED\n${[...unresolvedDeep].sort().join('\n')}\n`)
else console.error(issues.slice(0, 60).join('\n'))
