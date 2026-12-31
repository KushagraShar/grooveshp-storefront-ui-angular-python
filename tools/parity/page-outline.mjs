/** A page as an outline two frameworks can agree on: what a visitor or a crawler gets, without what each leaves in it for itself. */
import { createRequire } from 'node:module';

const { parse } = createRequire(new URL('../../frontend/package.json', import.meta.url))('parse5');

/** Marks of Vue, Reka UI, Angular and their servers, and the attributes our directives are found by (`uiLabel`). */
const OWN_ATTRIBUTES = /^(data-host|ng[hb]|ng-.*|_ng.*|js(action|name)|ui[a-z]+|data-(v-.*|allow-mismatch|nuxt.*|server-rendered|ng.*|reka-.*|slider-impl|grace-area-trigger|hid|infer)|nonce|crossorigin)$/;
/** Said by one framework's element and meant by the other's without a word, or right only once the page is live. */
const SAYS_NOTHING = ({ nodeName }, name, value, all) =>
  (name === 'dir' && nodeName !== 'html') || (name === 'value' && value === '') || (nodeName === 'time' && name.startsWith('data-'))
  || (nodeName === 'img' && name === 'onerror') || (nodeName === 'ol' && name === 'name') || (nodeName === 'a' && name === 'value')
  || (name === 'aria-required' && value === 'false') || /^img-(width|height)$/.test(name)
  || (name === 'style' && /^outline: ?none;?$/.test(value)) || (name === 'id' && value === '') || /^data-(own-class|placeholder|complete|pinned|selected|selectable|expanded|hidden)$/.test(name)
  || name === 'contenteditable' && value === 'false' || name === 'aria-readonly' || name === 'selected'
  // The panel that a closed menu or list names is not in the page.
  || (name === 'aria-controls' && all['aria-expanded'] !== 'true' && all['role'] !== 'tab')
  // Which item of a group the Tab key reaches: Reka settles that in the browser.
  || (name === 'tabindex' && (value === '-1' || value === '0'))
  || (['data-orientation', 'data-active', 'data-disabled', 'data-state'].includes(name) && !['closed', 'open'].includes(value));
/** Reka places the thumbs of a slider in the browser. */
const PLACED_LATER = new Set(['thumb', 'range']);
const REFERENCES = new Set(['id', 'for', 'aria-labelledby', 'aria-controls', 'aria-describedby', 'aria-owns', 'aria-activedescendant', 'headers', 'list', 'form']);
/** Ids that count up. */
const COUNTED_ID = /(?<![\w-])[a-z][a-z-]*-(?:v-)?s?\d[\w-]*/g;
const BUILD_FILE = /\/(?:_nuxt\/)?(?:styles\.css$|[\w.~-]*[-.][\w-]{8,}\.(?:js|css)$)/;

const childrenOf = node => (node.content ?? node).childNodes ?? [];
const attributesOf = node => Object.fromEntries((node.attrs ?? []).map(({ prefix, name, value }) => [prefix ? `${prefix}:${name}` : name, value]));

const styleOf = value => value.split(';').filter(part => !part.trim().startsWith('--reka-')).map(part => part.split(':').map(piece => piece.trim()).join(':')).filter(Boolean).sort().join(';');
const classesOf = value => [...new Set(value.split(/\s+/).filter(name => name && !name.startsWith('router-link-')))].sort().join(' ');

/** Structured data, with its keys in order. */
function sorted(value) {
  if (Array.isArray(value)) return value.map(sorted);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, one]) => [key, sorted(one)]));
}

export function outlineOf(html, { origin }) {
  const document = parse(html);
  const root = childrenOf(document).find(node => node.nodeName === 'html');
  const [head, body] = ['head', 'body'].map(name => childrenOf(root).find(node => node.nodeName === name));
  // An id that counts up is written as the kind of element it names, so a reference to the wrong one still shows.
  const kinds = new Map();
  const collect = (node) => {
    const { id, 'data-slot': slot } = attributesOf(node);
    if (id) kinds.set(id, `#${node.nodeName}${slot ? `.${slot}` : ''}`);
    childrenOf(node).forEach(collect);
  };
  collect(document);
  const counted = value => value.replace(COUNTED_ID, id => kinds.get(id) ?? (/(?:^v|-v)-\d/.test(id) ? '#nowhere' : id));
  const plainValue = (name, value) => {
    if (name === 'class') return classesOf(value);
    if (name === 'style') return styleOf(value);
    const own = value.replaceAll(origin, '{origin}');
    return REFERENCES.has(name) ? counted(own) : own;
  };
  const describe = (node) => {
    const all = attributesOf(node);
    const attributes = Object.entries(all)
      .filter(([name, value]) => !OWN_ATTRIBUTES.test(name) && !SAYS_NOTHING(node, name, value, all))
      .filter(([name]) => !(PLACED_LATER.has(all['data-slot']) && ['style', 'aria-valuenow'].includes(name)) && !name.startsWith('--reka'))
      .map(([name, value]) => [name, plainValue(name, value)])
      .filter(([name, value]) => name !== 'id' || !value.startsWith('#'))
      .filter(([name, value]) => !((name === 'class' || name === 'style') && value === ''))
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, value]) => (value === '' ? name : `${name}=${JSON.stringify(value)}`));
    return [node.nodeName, ...attributes].join(' ');
  };

  const headLines = [];
  for (const node of childrenOf(head)) {
    const attributes = attributesOf(node);
    if (node.nodeName === 'title') headLines.push(`title ${JSON.stringify(childrenOf(node).map(({ value }) => value).join('').trim())}`);
    else if (node.nodeName === 'meta' || (node.nodeName === 'link' && !BUILD_FILE.test(attributes.href ?? ''))) headLines.push(describe(node));
    else if (node.nodeName === 'style' && attributes.id?.startsWith('tenant')) headLines.push(`style ${attributes.id}`);
    else if (node.nodeName === 'script' && attributes.src && attributes.type !== 'module') headLines.push(`script ${attributes.src}`);
  }

  const bodyLines = [];
  const dataLines = [];
  const write = (nodes, depth) => {
    const indent = ' '.repeat(depth);
    let text = '';
    const flush = () => {
      const words = text.replace(/\s+/g, ' ').trim();
      if (words) bodyLines.push(`${indent}${JSON.stringify(words)}`);
      text = '';
    };
    for (const node of nodes) {
      if (node.nodeName === '#text') { text += node.value; continue; }
      if (node.nodeName === '#comment') continue;
      const attributes = attributesOf(node);
      if (node.nodeName === 'script') {
        if (attributes.type === 'application/ld+json') dataLines.push(JSON.stringify(sorted(JSON.parse(childrenOf(node)[0].value)), null, 1).replaceAll(origin, '{origin}'));
        continue;
      }
      if (['style', 'template', 'link'].includes(node.nodeName)) continue;
      // Reka's stand-ins for the browser's own form, drawn on the server for want of knowing whether there is a form.
      if (['input', 'select'].includes(node.nodeName) && attributes['aria-hidden'] === 'true') continue;
      // Where `<ClientOnly>` draws in the browser, Nuxt leaves an empty element.
      if (node.nodeName === 'span' && node.attrs.length === 0 && node.childNodes.length === 0) continue;
      flush();
      // A drawn icon: the one app has the `<svg>` itself, the other a box around it.
      if (/\biconify\b/.test(attributes.class) && (node.nodeName === 'svg' || childrenOf(node).some(child => child.nodeName === 'svg'))) {
        bodyLines.push(`${indent}icon class=${JSON.stringify(classesOf(attributes.class).replace(/\bi(conify-)?-[\w:-]+\s?/g, ''))}`);
        continue;
      }
      const isWrapper = 'data-host' in attributes || attributes.id === '__nuxt' || attributes.id === 'storefront' || attributes.id === 'teleports';
      if (isWrapper) { write(childrenOf(node), depth); continue; }
      bodyLines.push(`${indent}${describe(node)}`);
      write(childrenOf(node), depth + 1);
    }
    flush();
  };
  write(childrenOf(body), 0);
  const data = childrenOf(head).filter(node => node.nodeName === 'script' && attributesOf(node).type === 'application/ld+json');
  write(data, 0);
  return {
    head: [describe(root), describe(body), ...headLines.sort()].join('\n'),
    body: bodyLines.join('\n'),
    data: dataLines.join('\n'),
  };
}
