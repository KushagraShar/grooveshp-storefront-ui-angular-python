// Turns a `.ts` file (composable, store, util, plugin...) into its counterpart: the same code over signals, with its imports written out.
import { createImports, explicitImports, lazyComponent, mapExplicitImport } from './imports.mjs'
import { LIBRARY_TYPES, LIBRARY_VALUES } from './libraries.mjs'
import { kebab, targetPath } from './names.mjs'
import { createRewriter } from './rewrite.mjs'

export function convertModule(tools, env, relFile) {
  const { ts, MagicString } = tools
  const { oracle, names, catalogue, original } = env
  const file = `${original}/${relFile}`
  const source = ts.sys.readFile(file)
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const s = new MagicString(source)
  const issues = []
  const report = issue => issues.push(issue)

  const declared = new Set()
  const localTypes = new Set()
  const explicit = new Map()
  const explicitComponents = new Map()
  let header = 0
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement)) {
      for (const entry of statement.importClause ? explicitImports(ts, statement) : []) {
        explicit.set(entry.local, entry)
        const resolved = names.resolveSpecifier(entry.specifier, relFile)
        if (resolved?.endsWith('.vue') && entry.exported === 'default') explicitComponents.set(entry.local, resolved)
      }
    }
    if ((ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) || ts.isEnumDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name) localTypes.add(statement.name.text)
  }
  const imports = createImports([...localTypes])
  const useComponentValue = (name, { lazy = false } = {}) => {
    const meta = catalogue.component(name, relFile, explicitComponents)
    if (!meta) return undefined
    catalogue.noteUse(meta.file, { classes: true, attrs: true })
    if (lazy && meta.lazy && meta.file) return lazyComponent(imports, names.importPath(meta.file, relFile), meta.className)
    return imports.add(meta.file ? names.importPath(meta.file, relFile) : meta.importPath, meta.className)
  }
  const useImport = (entry, local) => (entry.specifier === '#components' ? useComponentValue(entry.exported) : explicitComponents.has(local) ? useComponentValue(local)
    : mapExplicitImport(entry, { names, relFile, imports, catalogue, values: LIBRARY_VALUES, types: LIBRARY_TYPES, report })) ?? local

  const context = {
    mode: 'module', base: 0, props: new Map(), explicitImports: explicit, localTypes, report, addImport: imports.add, useImport, useComponentValue,
    markDeep: (signal, node) => {
      const object = signal.kind === 'ref' ? signal.object : node
      const name = object.getText().split('.').at(-1)
      env.noteDeep(file, name, object)
    },
    isDeep: node => env.isDeep(file, node),
  }
  const rewriter = createRewriter({ ts, oracle, names, s, file, relFile, ctx: context })
  for (const statement of sourceFile.statements) rewriter.declaredIn({ statements: [statement] }).forEach(name => declared.add(name))

  let kept
  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement)) {
      if (!statement.importClause) imports.side(statement.moduleSpecifier.text)
      s.remove(statement.getStart(), statement.end + (source[statement.end] === '\r' ? 2 : source[statement.end] === '\n' ? 1 : 0))
      continue
    }
    kept ??= statement
    if (ts.isExportDeclaration(statement)) { exportFrom(statement); continue }
    if (ts.isModuleDeclaration(statement)) { report(`declares a module: ${statement.name.getText()}`); continue }
    rewriter.visit(statement, [declared])
  }
  function exportFrom(statement) {
    if (!statement.moduleSpecifier) return
    const target = names.resolveSpecifier(statement.moduleSpecifier.text, relFile)
    if (target) s.overwrite(statement.moduleSpecifier.getStart(), statement.moduleSpecifier.end, `'${names.importPath(target, relFile)}'`)
  }
  for (const entry of dynamicImports(sourceFile)) {
    const target = names.resolveSpecifier(entry.text, relFile)
    const [, ui] = /^@nuxt\/ui\/components\/(?:.*\/)?(\w+)\.vue$/.exec(entry.text) ?? []
    if (ui) {
      s.overwrite(entry.getStart(), entry.end, `'@ui/${kebab(ui)}/${kebab(ui)}'`)
      s.appendLeft(entry.parent.end, `.then(m => m.Ui${ui})`)
    }
    if (!target) continue
    s.overwrite(entry.getStart(), entry.end, `'${names.importPath(target, relFile)}'`)
    if (target.endsWith('.vue')) {
      catalogue.noteUse(target, { classes: true, attrs: true })
      s.appendLeft(entry.parent.end, `.then(m => m.${catalogue.classNameOf(target)})`)
    }
  }
  function dynamicImports(root) {
    const found = []
    const visit = (node) => {
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteralLike(node.arguments[0])) found.push(node.arguments[0])
      if (ts.isImportTypeNode(node)) report(`import type node ${node.getText()}`)
      ts.forEachChild(node, visit)
    }
    visit(root)
    return found
  }

  const target = `${targetPath(relFile)}.ts`
  void header
  const written = imports.print()
  const text = s.toString().replace(/^\s*\n/, '')
  const files = { [target]: written ? placeImports(text, written) : text }
  return { files, issues, mode: 'module', target }
}

/** Below a comment about the whole file, above everything else. */
function placeImports(text, imports) {
  const [comment] = /^(?:\/\/[^\n]*\n|\/\*(?!\*)[\s\S]*?\*\/\s*\n)+/.exec(text) ?? ['']
  return `${comment}${imports}\n\n${text.slice(comment.length)}`
}
