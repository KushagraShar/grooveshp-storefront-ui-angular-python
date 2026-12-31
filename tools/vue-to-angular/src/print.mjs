// Prints an Angular template from nodes, without adding whitespace that the browser would show.
const WIDTH = 120
const INDENT = '  '

/** Nodes: `{ kind: 'text', value }`, `{ kind: 'comment', value }`, `{ kind: 'element', tag, attrs, children, isVoid }`, `{ kind: 'block', clauses: [{ header, children }] }`, `{ kind: 'let', value }`. */
export function printTemplate(nodes) {
  return `${block(nodes, '')}\n`.replace(/[ \t]+$/gm, '')
}

const isInline = node => node.kind === 'text'
const holdsText = nodes => nodes.some(isInline)

function openTag(node, indent) {
  const end = node.selfClosing ? ' />' : '>'
  const single = `<${node.tag}${node.attrs.map(attr => ` ${attr}`).join('')}${end}`
  if (indent.length + single.length <= WIDTH || node.attrs.length === 0) return single
  return `<${node.tag}\n${node.attrs.map(attr => `${indent}${INDENT}${attribute(attr, indent + INDENT)}`).join('\n')}\n${indent}${end.trim()}`
}

/** A bound expression too long for a line is laid out over several. */
function attribute(text, indent) {
  const [, name, value] = /^([[(][^=]+)="([\s\S]*)"$/.exec(text) ?? []
  if (!name || indent.length + text.length <= WIDTH || value.includes('\n')) return text
  return `${name}="${layOut(value, indent, name.length + 2)}"`
}

/** Splits the outermost brackets of an expression over lines, one item each, and what is still too long in them. */
export function layOut(text, indent, used = 0) {
  if (indent.length + used + text.length <= WIDTH) return text
  const open = firstBracket(text)
  if (open < 0) return text
  const close = closing(text, open)
  if (close !== text.length - 1) return text
  const items = splitItems(text.slice(open + 1, close))
  if (!items.length) return text
  const inner = indent + INDENT
  return `${text.slice(0, open + 1)}\n${items.map(item => `${inner}${layOut(item, inner)}`).join(',\n')}\n${indent}${text[close]}`
}
function firstBracket(text) {
  const [head] = /^(?:\w[\w.]*: )?(?:'[^']*': )?[\w.$]*(?=[([{])/.exec(text) ?? []
  return head === undefined ? -1 : head.length
}
/** Walks an expression outside its strings: `each(character, position, depth)`, until it returns true. */
function walk(text, each, from = 0) {
  let depth = 0
  let quote
  for (let i = from; i < text.length; i++) {
    const c = text[i]
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = undefined; continue }
    if (c === '\'' || c === '`') { quote = c; continue }
    if (text.startsWith('&quot;', i)) { i = text.indexOf('&quot;', i + 6) + 5; continue }
    if ('([{'.includes(c)) depth++
    if (')]}'.includes(c)) depth--
    if (each(c, i, depth)) return
  }
}
function closing(text, open) {
  let found = -1
  walk(text, (c, i, depth) => { if (depth === 0) { found = i; return true } return false }, open)
  return found
}
function splitItems(text) {
  const cuts = []
  walk(text, (c, i, depth) => { if (c === ',' && depth === 0) cuts.push(i); return false })
  return [...cuts, text.length].map((cut, i) => text.slice(i ? cuts[i - 1] + 1 : 0, cut).trim()).filter(Boolean)
}

function block(nodes, indent) {
  if (holdsText(nodes)) return `${indent}${tight(nodes, indent)}`
  return nodes.map(node => `${indent}${one(node, indent)}`).join('\n')
}

function one(node, indent) {
  switch (node.kind) {
    case 'let': return `@let ${node.value};`
    case 'comment': return `<!-- ${node.value.trim().replace(/\n\s*/g, `\n${indent}     `)} -->`
    case 'text': return node.value
    case 'block': return node.clauses.map(({ header, children }) =>
      (holdsText(children)
        ? `${header} {${tight(children, indent)}}`
        : `${header} {\n${block(children, indent + INDENT)}${children.length ? `\n${indent}` : indent}}`)).join('\n' + indent)
    case 'element': {
      if (node.isVoid) return openTag(node, indent)
      if (!node.children.length) return node.selfClosing ? openTag(node, indent) : `${openTag(node, indent)}</${node.tag}>`
      if (holdsText(node.children)) return `${openTag(node, indent)}${tight(node.children, indent + INDENT)}</${node.tag}>`
      return `${openTag(node, indent)}\n${block(node.children, indent + INDENT)}\n${indent}</${node.tag}>`
    }
  }
}

/** Content with text in it: nothing may be added between its nodes, but a space it has may become a line break. */
function tight(nodes, indent) {
  const text = nodes.map(node => (node.kind === 'text' ? breakable(node.value) : one(node, indent))).join('')
  const lastLine = value => value.slice(value.lastIndexOf('\n') + 1)
  return text.split(BREAK).reduce((written, part) => {
    const [head] = part.split('\n')
    return lastLine(written).length + 1 + head.length > WIDTH ? `${written}\n${indent}${part}` : `${written} ${part}`
  })
}
const BREAK = '\u0001'
/** Marks the spaces of a text that stand outside `{{ }}`. */
const breakable = text => text.split(/(\{\{[\s\S]*?\}\})/).map((part, i) => (i % 2 ? part : part.replaceAll(' ', BREAK))).join('')
