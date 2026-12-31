// The table of pages: what Nuxt read from the files under `app/pages` and from the `definePageMeta` of each.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { targetPath } from './names.mjs'

/** `[slug]` -> `:slug`, `[[page]]` -> `:page?`, `[...rest]` -> `:rest(.*)*`. */
const segmentPath = segment => segment
  .replace(/^\[\.\.\.(\w+)\]$/, ':$1(.*)*').replace(/^\[\[(\w+)\]\]$/, ':$1?').replace(/^\[(\w+)\]$/, ':$1')

function addressOf(file) {
  const segments = file.replace(/^app\/pages\//, '').replace(/\.vue$/, '').split('/')
  if (segments.at(-1) === 'index') segments.pop()
  return {
    path: `/${segments.map(segmentPath).join('/')}`,
    name: segments.map(segment => segment.replace(/[[\].]/g, '')).join('-') || 'index',
  }
}

export function createPageTable({ ts, sfc }, original, files, classOf) {
  const imports = new Set([`import { isCustomPageSlug } from '@shared/utils/custom-page-slug';`])
  const entries = files.map((file) => {
    const source = readFileSync(join(original, file), 'utf8')
    const { descriptor } = sfc.parse(source)
    const setup = ts.createSourceFile('page.ts', descriptor.scriptSetup?.content ?? '', ts.ScriptTarget.Latest, true)
    let meta
    setup.forEachChild((statement) => {
      const call = ts.isExpressionStatement(statement) && ts.isCallExpression(statement.expression) ? statement.expression : undefined
      if (call?.expression.getText() === 'definePageMeta') meta = call.arguments[0]
    })
    const given = Object.fromEntries((meta?.properties ?? []).map(property => [property.name.getText(), property.initializer?.getText() ?? property.getText()]))
    const { path, alias, validate, middleware, ...own } = given
    const address = addressOf(file)
    const record = [`name: '${address.name}'`, `path: ${path ?? `'${address.path}'`}`]
    if (alias) record.push(`alias: ${alias}`)
    const said = Object.entries(own).filter(([key]) => ['layout', 'robots', 'signInReturn', 'groupSections'].includes(key)).map(([key, value]) => `${key}: ${value}`)
    const isList = middleware && /^\[/.test(middleware) && !/=>|function/.test(middleware)
    if (isList) said.push(`middleware: ${middleware.replace(/\/\/.*$/gm, '').replace(/\s+/g, ' ')}`)
    // A guard written into the page itself is a file of its own here, named like the page.
    if (middleware && !isList) said.push(`middleware: ['${address.name.replace(/^_/, '')}']`)
    record.push(`meta: { ${said.join(', ')} }`)
    if (validate) record.push(`validate: ${validate}`)
    const target = targetPath(file).replace(/^pages\//, './')
    record.push(`load: () => import('${target}').then(page => page.${classOf(file)})`)
    return `  { ${record.join(', ')} },`
  })
  return [
    ...imports, `import type { PageRecord } from '@core/routing/route-location';`, '',
    '/** Every page: its name, its address, what it says of itself, and its script. */',
    `export const PAGES: PageRecord[] = [`, ...entries.sort(), `];`, '',
  ].join('\n')
}
