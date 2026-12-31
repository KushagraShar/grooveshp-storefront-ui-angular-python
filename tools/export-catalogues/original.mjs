/**
 * Loads modules of the ORIGINAL Nuxt storefront outside a Nitro build, so the
 * export and golden scripts evaluate the real TypeScript instead of a copy.
 *
 * It is the resolution of the original's `unit` test project
 * (`vitest.config.mts`): the same aliases, the same auto-imports, the same
 * Nitro shims. The one difference is the two build-time virtual modules:
 * `#builder-blocks` and `#text-catalogue` are the REAL ones here, made by the
 * original's own module sources from `app/`, not the unit tests' fixtures.
 */
import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const BLOCKS_MODULE = '#builder-blocks'
const CATALOGUE_MODULE = '#text-catalogue'

/** The components option of the original's `nuxt.config.ts`, with its aliases resolved (`components:`). */
const COMPONENT_DIRS = [
  { path: 'app/components/variants/webside', prefix: 'Webside' },
  { path: 'app/components', prefix: '' },
]

/**
 * A Vite SSR server on the original at `root`. `load(module)` evaluates one, by
 * its path below the root or a virtual module's name; call `close()` at the end.
 */
export async function openOriginal(root) {
  const base = resolve(root)
  const path = relative => join(base, relative).replaceAll('\\', '/')
  const requireFromOriginal = createRequire(join(base, 'package.json'))
  const importFromOriginal = specifier => import(pathToFileURL(requireFromOriginal.resolve(specifier)).href)

  const { createServer } = await importFromOriginal('vite')
  const h3 = await importFromOriginal('h3')
  const nuxtRequire = createRequire(realpathSync(join(base, 'node_modules/nuxt/package.json')))
  const nitroServerRuntime = join(dirname(nuxtRequire.resolve('@nuxt/nitro-server/package.json')), 'dist/runtime/server.mjs').replaceAll('\\', '/')
  const nitroShim = path('test/helpers/nitro/runtime.ts')

  const helpers = await createServer({
    root: base,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  const { autoImports } = await helpers.ssrLoadModule('/test/helpers/autoImports.ts')
  const { NITRO_SHIM_IMPORTS } = await helpers.ssrLoadModule('/test/helpers/nitro/imports.ts')
  const { blockFiles, blocksModuleSource } = await helpers.ssrLoadModule('/modules/builder-blocks/source.ts')
  const { buildTextCatalogue } = await helpers.ssrLoadModule('/modules/text-catalogue/extract.ts')
  const { LOCALE_FILES, LOCALE_FILES_DIR } = await helpers.ssrLoadModule('/i18n/locales.ts')

  const virtual = {
    [BLOCKS_MODULE]: () => blocksModuleSource(blockFiles(path('app/blocks')), path('shared/builder/nuxt-ui/blocks.ts')),
    [CATALOGUE_MODULE]: () => {
      const catalogue = buildTextCatalogue({
        appDir: path('app'),
        localesDir: path(LOCALE_FILES_DIR),
        localeFiles: LOCALE_FILES,
        componentDirs: COMPONENT_DIRS.map(dir => ({ ...dir, path: path(dir.path) })),
      })
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(catalogue))})`
    },
  }

  const sources = dir => path(`${dir}/**/*.ts`)
  const server = await createServer({
    root: base,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    ssr: { noExternal: ['@nuxt/nitro-server', 'nuxt-auth-utils', 'nuxt'] },
    resolve: {
      alias: [
        { find: '~~', replacement: path('.') },
        { find: '@@', replacement: path('.') },
        { find: '~', replacement: path('app') },
        { find: '@/', replacement: `${path('app')}/` },
        { find: '#shared', replacement: path('shared') },
        { find: /^nuxt\/server$/, replacement: nitroServerRuntime },
        { find: /^(?:nitropack\/runtime|#internal\/nuxt\/route-rules\.mjs)$/, replacement: nitroShim },
        { find: /^nuxt\/internal\/server-runtime-config$/, replacement: nitroShim },
        { find: /^#cookie-control-options$/, replacement: path('test/helpers/nitro/cookieControlOptions.ts') },
        // The shim records calls with vitest's `vi`, which exists only inside a test run.
        { find: /^vitest$/, replacement: '\0vitest-stub' },
      ],
    },
    plugins: [
      {
        name: 'original:virtual-modules',
        enforce: 'pre',
        resolveId: id => (id in virtual ? `\0${id}` : id === '\0vitest-stub' ? id : undefined),
        load: (id) => {
          if (id === '\0vitest-stub') return 'export const vi = { fn: (implementation = () => undefined) => implementation }'
          return id.startsWith('\0#') ? virtual[id.slice(1)]?.() : undefined
        },
      },
      autoImports('nitro', {
        include: [sources('server'), sources('shared'), sources('app/blocks')],
        exclude: ['**/*.d.ts', '**/node_modules/**'],
        presets: [
          { from: 'h3', imports: Object.keys(h3).filter(name => !/^[A-Z]/.test(name) && name !== 'use') },
          { from: 'h3', imports: ['H3Event', 'H3Error'] },
          { from: nitroShim, imports: [...NITRO_SHIM_IMPORTS] },
        ],
        dirs: [sources('server/utils'), sources('shared')],
      }),
      autoImports('app-utils', {
        include: [sources('app/utils')],
        exclude: ['**/*.d.ts', '**/node_modules/**'],
        dirs: [path('app/utils/*.ts'), path('app/utils/*/index.ts'), sources('shared')],
      }),
    ],
  })

  return {
    root: base,
    load: module => server.ssrLoadModule(module.startsWith('#') ? module : `/${module}`),
    /** An installed package of the original, the very copy its own modules use. */
    importPackage: importFromOriginal,
    /** The same for a package that only another one depends on: `steps` names each of them, that one last. */
    importNestedPackage: (...steps) => {
      const name = steps.pop()
      const requireThere = steps.reduce((from, step) => createRequire(realpathSync(from.resolve(step))), requireFromOriginal)
      return import(pathToFileURL(requireThere.resolve(name)).href)
    },
    close: async () => {
      await server.close()
      await helpers.close()
    },
  }
}
