// node src/api-routes.mjs <original project> <frontend/src/app>
// Writes `core/api-routes.ts`: what each route of the storefront's own API answers, read from the types of the original's handlers.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { targetPath } from './names.mjs'
import { loadToolchain } from './toolchain.mjs'

const [originalArgument, target] = process.argv.slice(2)
const original = resolve(originalArgument).replaceAll('\\', '/')
const { ts } = loadToolchain(original)

const configPath = `${original}/.nuxt/tsconfig.server.json`
const { options, fileNames } = ts.parseJsonSourceFileConfigFileContent(ts.readJsonConfigFile(configPath, ts.sys.readFile), ts.sys, dirname(configPath), {}, configPath)
Object.assign(options, { noEmit: true, skipLibCheck: true, configFilePath: undefined })

// The handlers' answers as they are, not as Nitro's `Serialize` spells them out.
const routesPath = `${original}/.nuxt/types/raw-routes.ts`
const table = readFileSync(join(original, '.nuxt/types/nitro-routes.d.ts'), 'utf8')
const body = /interface InternalApi \{\n([\s\S]*?)\n {2}\}/.exec(table)[1].replace(/Simplify<Serialize<(Awaited<ReturnType<typeof import\('[^']+'\)\.default>>)>>/g, '$1')
const routesText = `export interface Raw {\n${body}\n}\n`

const host = ts.createCompilerHost(options)
const { getSourceFile, fileExists } = host
host.fileExists = name => name === routesPath || fileExists(name)
host.getSourceFile = (name, ...rest) => (name === routesPath ? ts.createSourceFile(name, routesText, ts.ScriptTarget.Latest, true) : getSourceFile(name, ...rest))
const program = ts.createProgram({ rootNames: [...fileNames, routesPath], options, host })
const checker = program.getTypeChecker()
const file = program.getSourceFile(routesPath)
const raw = checker.getTypeAtLocation(file.statements[0])

const FLAGS = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope

// ---- the shared types an answer may be, by the names of their properties ------------------------------------------------
const keyOf = type => type.getProperties().map(property => property.name).sort().join()
const named = new Map()
/** Where each shared type is, for those the original names without an import. */
const moduleOf = new Map()
for (const source of program.getSourceFiles()) {
  const own = source.fileName.startsWith(`${original}/shared/`) && source.fileName.slice(original.length + 1)
  if (!own || own.endsWith('.d.ts')) continue
  for (const symbol of checker.getExportsOfModule(checker.getSymbolAtLocation(source) ?? { exports: new Map() })) {
    if (!(symbol.flags & (ts.SymbolFlags.TypeAlias | ts.SymbolFlags.Interface))) continue
    moduleOf.set(symbol.name, `@${targetPath(own)}`)
    const type = checker.getDeclaredTypeOfSymbol(symbol)
    if (type.aliasTypeArguments?.length || type.typeParameters?.length || !(type.flags & ts.TypeFlags.Object) || checker.isArrayType(type) || type.getProperties().length < 2) continue
    if (/(Request|Writable|Data|Errors|Responses?)$/.test(symbol.name) && !/Detail|Summary/.test(symbol.name)) continue
    const known = named.get(keyOf(type)) ?? []
    named.set(keyOf(type), [...known, { name: symbol.name, type, module: `@${targetPath(own)}` }])
  }
}
const imports = new Map()
const seen = []
/** The type as the application would write it: by its shared name where one says the same. */
function write(type) {
  if (seen.includes(type)) return checker.typeToString(type, file, FLAGS)
  if (type.isUnion()) {
    const parts = [...new Set(type.types.map(write))]
    return parts.join(' | ').replace(/\bfalse \| true\b/, 'boolean')
  }
  if (type.flags & ts.TypeFlags.Any) return 'unknown'
  if (!(type.flags & ts.TypeFlags.Object)) return checker.typeToString(type, file, FLAGS)
  if (checker.isArrayType(type)) {
    const [element] = checker.getTypeArguments(type)
    const text = write(element)
    const isReadonly = type.symbol?.name === 'ReadonlyArray'
    return `${isReadonly ? 'readonly ' : ''}${(element.isUnionOrIntersection() || (/[ |&]/.test(text) && !text.startsWith('{'))) ? `(${text})` : text}[]`
  }
  const alike = named.get(keyOf(type)) ?? []
  const own = alike.find(one => checker.isTypeAssignableTo(type, one.type) && checker.isTypeAssignableTo(one.type, type))
    ?? alike.find(one => checker.isTypeAssignableTo(type, one.type)) ?? alike.find(one => checker.isTypeAssignableTo(one.type, type))
  if (own) {
    imports.set(own.name, own.module)
    return own.name
  }
  if (type.getCallSignatures().length || type.getNumberIndexType?.()) return checker.typeToString(type, file, FLAGS)
  const from = type.symbol?.declarations?.[0]?.getSourceFile().fileName ?? ''
  if (/node_modules\/(?!.*zod)/.test(from)) return type.symbol.name === 'Buffer' || type.symbol.name === 'Response' ? 'Blob' : checker.typeToString(type, file, FLAGS)
  seen.push(type)
  const index = type.getStringIndexType()
  const members = type.getProperties().map((property) => {
    const optional = property.flags & ts.SymbolFlags.Optional
    const written = write(checker.getTypeOfSymbol(property)).replace(/ \| undefined$|^undefined \| /, match => (optional ? '' : match))
    return `${/^[\w$]+$/.test(property.name) ? property.name : `'${property.name}'`}${optional ? '?' : ''}: ${written}`
  })
  if (index) members.push(`[key: string]: ${write(index)}`)
  seen.pop()
  return members.length ? `{ ${members.join('; ')} }` : 'object'
}

const lines = []
for (const route of raw.getProperties()) {
  // The browser and the pages ask `/api` only.
  if (!/^\/api\/(?!_evlog|_nuxt_icon|_auth)/.test(route.name)) continue
  const methods = checker.getTypeOfSymbol(route).getProperties()
    .map(method => `${method.name}: ${write(checker.getTypeOfSymbol(method))}`)
  lines.push(`  '${route.name}': { ${methods.join('; ')} };`)
}
// What an answer of allauth says of the session: its tokens stay with FastAPI.
const tidy = text => text
  .replace(/Omit<\{[^{}]*\} & \{ is_authenticated: boolean;? \}, AllAuthTokenName>/g, '{ is_authenticated: boolean }')
  .replace(/Omit<\{[^{}]*\}(?: & \{[^{}]*\})?, AllAuthTokenName>/g, 'object')
  .replace(/\bBuffer(<ArrayBuffer>)?/g, 'Blob').replace(/\bany\b/g, 'unknown')
  .replace(/globalThis\.(\w+)/g, (_, name) => { if (moduleOf.has(name)) imports.set(name, moduleOf.get(name)); return name })
lines.splice(0, lines.length, ...lines.map(tidy))
if (process.argv.includes('--show')) console.log(lines.join('\n'))
const byModule = Map.groupBy([...imports], ([, module]) => module)
const importLines = [...byModule].sort().map(([module, names]) => `import type { ${names.map(([name]) => name).sort().join(', ')} } from '${module}';`)
writeFileSync(join(target, 'core/api-routes.ts'), `${importLines.join('\n')}\n\n/** What each route of the storefront's own API answers, by method (\`backend/app/routes\`). */\nexport interface ApiRoutes {\n${lines.join('\n')}\n}\n`)
console.error(`${lines.length} routes, ${imports.size} shared types, ${lines.join('').length} characters`)
