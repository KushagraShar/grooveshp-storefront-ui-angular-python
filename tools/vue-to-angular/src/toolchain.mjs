// The Vue/TypeScript toolchain of the original project: its own versions, so types are resolved exactly as it does.
import { createRequire } from 'node:module'
import { readdirSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'

export function loadToolchain(original) {
  const store = join(original, 'node_modules/.pnpm')
  const packageDir = (prefix, name) => {
    const dir = readdirSync(store).find(entry => entry.startsWith(prefix))
    if (!dir) throw new Error(`${prefix} is not installed in ${original}`)
    return realpathSync(join(store, dir, 'node_modules', name))
  }
  const fromVueTsc = createRequire(join(packageDir('vue-tsc@', 'vue-tsc'), 'package.json'))
  const fromVue = createRequire(join(packageDir('@vue+compiler-sfc@', '@vue/compiler-sfc'), 'package.json'))
  const ts = fromVueTsc('typescript')
  const vue = fromVueTsc('@vue/language-core')
  const { proxyCreateProgram } = fromVueTsc('@volar/typescript')
  const sfc = createRequire(import.meta.url)(join(packageDir('@vue+compiler-sfc@', '@vue/compiler-sfc')))
  const dom = fromVue('@vue/compiler-dom')
  const MagicString = fromVue('magic-string').default ?? fromVue('magic-string')
  const yaml = createRequire(join(original, 'package.json'))('yaml')
  return { ts, vue, proxyCreateProgram, sfc, dom, MagicString, yaml }
}

/** One program over the whole application, with `.vue` files typed through Volar. */
export function createTypedProgram(tools, original) {
  const { ts, vue, proxyCreateProgram } = tools
  const configPath = join(original, '.nuxt/tsconfig.app.json').replaceAll('\\', '/')
  const { vueOptions } = vue.createParsedCommandLine(ts, ts.sys, configPath)
  const { options, fileNames } = ts.parseJsonSourceFileConfigFileContent(
    ts.readJsonConfigFile(configPath, ts.sys.readFile), ts.sys, dirname(configPath), {}, configPath, undefined,
    [{ extension: 'vue', isMixedContent: true, scriptKind: ts.ScriptKind.Deferred }],
  )
  Object.assign(options, { noEmit: true, skipLibCheck: true, configFilePath: undefined, allowNonTsExtensions: true })
  let scripts
  const createProgram = proxyCreateProgram(ts, ts.createProgram, () => ({
    languagePlugins: [vue.createVueLanguagePlugin(ts, options, vueOptions)],
    setup(context) { scripts = context },
  }))
  const host = ts.createCompilerHost(options)
  const program = createProgram({ rootNames: fileNames, options, host })
  const checker = program.getTypeChecker()

  const mappings = new Map()
  /** The positions Volar generated from an offset of a `.vue` file, in the text TypeScript has of it. */
  function generatedOffsets(fileName, offset) {
    let known = mappings.get(fileName)
    if (!known) {
      const [service] = scripts.getServiceScript(fileName)
      const shift = !service || service.preventLeadingOffset ? 0 : ts.sys.readFile(fileName).length
      mappings.set(fileName, known = { shift, list: service?.code.mappings ?? [] })
    }
    const found = []
    for (const { sourceOffsets, generatedOffsets: generated, lengths } of known.list) {
      for (let i = 0; i < sourceOffsets.length; i++) {
        const delta = offset - sourceOffsets[i]
        if (delta >= 0 && delta < Math.max(lengths[i], 1)) found.push(generated[i] + delta + known.shift)
      }
    }
    return found
  }
  // The configuration names the application's own files; of the shared ones only those it reaches are wanted.
  const sharedNames = program.getSourceFiles().map(file => file.fileName)
    .filter(name => /\/shared\/.*\.ts$/.test(name) && !name.includes('/node_modules/') && !name.endsWith('.d.ts') && !fileNames.includes(name))
  return { program, checker, fileNames: [...fileNames, ...sharedNames], generatedOffsets }
}
