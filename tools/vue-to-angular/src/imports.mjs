// The import statements of one generated file.
export function createImports(ownNames = []) {
  const modules = new Map()
  const taken = new Map(ownNames.map(name => [name, 'own']))

  /** Registers an import and returns the name it has in this file. */
  function add(module, exported, local = exported, typeOnly = false) {
    const list = modules.get(module) ?? new Map()
    modules.set(module, list)
    const known = [...list.values()].find(entry => entry.exported === exported && entry.wanted === local)
    if (known) {
      known.typeOnly &&= typeOnly
      return known.local
    }
    let name = local
    const suffix = typeOnly ? 'Type' : module.includes('/components/') ? 'Component' : 'Value'
    while (taken.has(name)) name += suffix
    taken.set(name, module)
    list.set(name, { exported, local: name, wanted: local, typeOnly })
    return name
  }
  const rank = module => (module.startsWith('@angular') ? 0 : module.startsWith('@core') ? 2 : module === '@ui' ? 3 : module.startsWith('@shared') ? 4 : module.startsWith('@app') ? 5 : module.startsWith('.') ? 6 : 1)
  function print(ownModule) {
    const lines = []
    const sorted = [...modules].filter(([module]) => module !== ownModule).sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    for (const [module, list] of sorted) {
      const entries = [...list.values()].sort((a, b) => a.local.localeCompare(b.local))
      const write = (chosen, keyword) => {
        const plain = chosen.filter(({ exported }) => exported !== 'default' && exported !== '*')
        for (const { exported, local } of chosen) {
          if (exported === 'default') lines.push(`import ${keyword}${local} from '${module}';`)
          if (exported === '*') lines.push(`import ${keyword}* as ${local} from '${module}';`)
        }
        if (plain.length) lines.push(`import ${keyword}{ ${plain.map(({ exported, local }) => (exported === local ? local : `${exported} as ${local}`)).join(', ')} } from '${module}';`)
      }
      write(entries.filter(entry => !entry.typeOnly), '')
      write(entries.filter(entry => entry.typeOnly), 'type ')
    }
    return lines.join('\n')
  }
  return { add, print, taken, side: module => modules.set(module, modules.get(module) ?? new Map()) }
}

/** The replacement of one entry of an explicit import, or undefined for one that needs none. */
export function mapExplicitImport({ specifier, exported, local, typeOnly }, { names, relFile, imports, catalogue, values, types, report }) {
  const target = names.resolveSpecifier(specifier, relFile)
  if (target) {
    if (target.endsWith('.vue')) {
      const className = catalogue.classNameOf(target)
      return imports.add(names.importPath(target, relFile), exported === 'default' ? className : exported, exported === 'default' ? local : local, typeOnly)
    }
    return imports.add(names.importPath(target, relFile), exported, local, typeOnly)
  }
  const isFramework = /^(vue|#imports|#app|#components|#ui|#build|nuxt|@nuxt|@nuxtjs|@vue|@vueuse|pinia|vue-router|@unhead|h3|nitropack|ofetch|reka-ui|vue-i18n|@intlify|#nuxt|#i18n|nuxt-schema-org|@iconify)/.test(specifier)
  if (!isFramework) return imports.add(specifier, exported, local, typeOnly)
  if (specifier.startsWith('#components')) return undefined
  const known = (typeOnly ? types : values).get(exported) ?? (typeOnly ? values : types).get(exported)
  if (known) return imports.add(known[0], known[1], local === exported ? known[1] : local, typeOnly || !values.has(exported))
  const auto = (typeOnly ? names.types : names.values).get(exported)
  if (auto && names.isOwn(auto.from)) return imports.add(names.importPath(auto.from, relFile), auto.name, local, typeOnly)
  report(`import { ${exported} } from '${specifier}'`)
  return imports.add(specifier, exported, local, typeOnly)
}

/** Lists the names an import declaration brings in. */
export function explicitImports(ts, statement) {
  const specifier = statement.moduleSpecifier.text
  const clause = statement.importClause
  if (!clause) return []
  const wholeType = clause.isTypeOnly || clause.phaseModifier === ts.SyntaxKind.TypeKeyword
  const found = []
  if (clause.name) found.push({ specifier, exported: 'default', local: clause.name.text, typeOnly: wholeType })
  if (clause.namedBindings) {
    if (ts.isNamespaceImport(clause.namedBindings)) found.push({ specifier, exported: '*', local: clause.namedBindings.name.text, typeOnly: wholeType })
    else for (const element of clause.namedBindings.elements) found.push({ specifier, exported: (element.propertyName ?? element.name).text, local: element.name.text, typeOnly: wholeType || element.isTypeOnly })
  }
  return found
}

/** A component fetched when it is first drawn, as an expression. */
export function lazyComponent(imports, path, className) {
  imports.add('@core/lazy-component', 'asyncComponent')
  return `asyncComponent(() => import('${path}').then(m => m.${className}))`
}
