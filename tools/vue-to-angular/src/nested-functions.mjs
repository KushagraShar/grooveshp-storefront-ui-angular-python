// In a component's setup a nested `function` has no `this` of the component, an arrow has: those that need it become arrows.

/** `text` with every nested function that reaches for `this` written as a constant arrow function. */
export function arrowsForThis({ ts, MagicString }, text) {
  if (!/\bfunction\b/.test(text) || !/\bthis\b/.test(text)) return text
  const file = ts.createSourceFile('generated.ts', text, ts.ScriptTarget.Latest, true)
  const s = new MagicString(text)

  const reachesThis = (root) => {
    let found = false
    const visit = (node) => {
      if (node.kind === ts.SyntaxKind.ThisKeyword) found = true
      if (found || ts.isClassLike(node) || ts.isMethodDeclaration(node) || ts.isFunctionExpression(node)) return
      node.forEachChild(visit)
    }
    root.forEachChild(visit)
    return found
  }
  const visit = (node, depth) => {
    const isNested = ts.isFunctionDeclaration(node) && depth > 0 && node.body && !node.asteriskToken
    if (isNested && reachesThis(node)) {
      const open = node.typeParameters?.pos ?? node.parameters.pos
      // From `async function name` to what follows the name: its type parameters or its parameters.
      const isAsync = node.modifiers?.some(one => one.kind === ts.SyntaxKind.AsyncKeyword)
      s.overwrite(node.getStart(), open - 1, `const ${node.name.text} = ${isAsync ? 'async ' : ''}`)
      s.appendRight(node.body.getStart(), '=> ')
      s.appendLeft(node.end, ';')
    }
    const deeper = depth + (ts.isFunctionLike(node) || ts.isPropertyDeclaration(node) ? 1 : 0)
    node.forEachChild(child => visit(child, deeper))
  }
  visit(file, 0)
  return s.toString()
}
