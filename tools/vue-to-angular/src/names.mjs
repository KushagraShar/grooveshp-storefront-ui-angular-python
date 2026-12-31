// Where a source file goes, what it is called there, and which module gives a name that Nuxt imported by itself.
import { readFileSync } from 'node:fs'
import { dirname, join, posix } from 'node:path'

export function kebab(name) {
  return name
    .replace(/([a-z\d])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .replace(/[_\s]+/g, '-')
    .toLowerCase()
    .replace(/^2-fa/, '2fa').replace(/b-2-b|b2-b/g, 'b2b').replace(/ga-4/g, 'ga4')
}
export const pascal = name => kebab(name).split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('')
export const camel = name => name.replace(/-([a-z\d])/g, (_, c) => c.toUpperCase())

/** `app/components/Cart/ItemCard.vue` -> `components/cart/item-card` (under src/app, without extension). */
export function targetPath(source) {
  const bare = source.replace(/\.(vue|m?ts|json)$/, '').replace(/\.client$|\.server$|\.global$/, '')
  const parts = bare.replace(/^app\//, '').split('/')
  if (source.endsWith('.vue') && parts.at(-1) === 'index' && parts.length > 2) parts.push(parts.at(-2)), parts.splice(-2, 1)
  return parts.map(part => (part.startsWith('[') ? part.replace(/[[\].]/g, '') : part.replace(/^_/, ''))).map(kebab).join('/')
}

export function createNames(original) {
  const nuxt = join(original, '.nuxt')
  const rel = (from, base) => posix.relative(original, posix.join(base, from))
  const isOwn = path => /^(app|shared|i18n)\//.test(path)

  const values = new Map()
  const types = new Map()
  const importsDts = readFileSync(join(nuxt, 'types/imports.d.ts'), 'utf8')
  const typesDir = posix.join(original, '.nuxt/types')
  for (const [, name, from, exported, bracketed] of importsDts.matchAll(/^ {2}const ([\w$]+): typeof import\('([^']+)'\)(?:\.([\w$]+)|\['([^']+)'\])/gm)) {
    values.set(name, { from: from.startsWith('.') ? rel(from, typesDir) : from, name: exported ?? bracketed })
  }
  for (const [, list, from] of importsDts.matchAll(/^ {2}export type \{ ([^}]+) \} from '([^']+)'/gm)) {
    for (const entry of list.split(',')) {
      const [exported, name = exported] = entry.trim().split(/ as /)
      types.set(name, { from: from.startsWith('.') ? rel(from, typesDir) : from, name: exported })
    }
  }

  const components = new Map()
  for (const [, name, from] of readFileSync(join(nuxt, 'components.d.ts'), 'utf8').matchAll(/^export const (\w+): (?:LazyComponent<)?typeof import\("([^"]+)"\)/gm)) {
    components.set(name, from.startsWith('.') ? rel(from, nuxt.replaceAll('\\', '/')) : from)
  }
  /** Every component by its file, under its shortest eager name. */
  const nameOfFile = new Map()
  for (const [name, file] of components) {
    if (!isOwn(file) || name.startsWith('Lazy')) continue
    const known = nameOfFile.get(file)
    if (!known || name.length < known.length) nameOfFile.set(file, name)
  }

  /** The source file an import specifier of `file` leads to, or undefined for a package. */
  function resolveSpecifier(specifier, file) {
    if (specifier.startsWith('~~/') || specifier.startsWith('@@/')) return specifier.slice(3)
    if (specifier.startsWith('~/') || specifier.startsWith('@/')) return `app/${specifier.slice(2)}`
    if (specifier.startsWith('#shared/')) return `shared/${specifier.slice(8)}`
    if (specifier.startsWith('#cookie-control/')) return `shared/cookie-control/${specifier.slice(16)}`
    if (specifier.startsWith('.')) return posix.join(posix.dirname(file), specifier)
    return undefined
  }

  /** The import path, in the new project, of a source file. */
  function importPath(source, fromFile) {
    const target = targetPath(source)
    const own = targetPath(fromFile)
    const extension = source.endsWith('.json') ? '.json' : ''
    if (dirname(own) === dirname(target)) return `./${posix.basename(target)}${extension}`
    return `${target.startsWith('shared/') ? `@shared/${target.slice(7)}` : `@app/${target}`}${extension}`
  }

  return { values, types, components, nameOfFile, resolveSpecifier, importPath, isOwn }
}
