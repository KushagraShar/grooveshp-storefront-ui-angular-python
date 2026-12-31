/**
 * PostCSS plugin: makes the utility classes see through component hosts.
 *
 * Every Angular component adds a host element around its template. Hosts carry `data-host` and are
 * `display: contents`, so layout ignores them, but selectors do not: in `<div class="space-y-4"><ui-card><div>`
 * the card is no longer a child of the div, and it is always the first and last child of its own host.
 *
 * This rewrites the selectors of `@layer utilities` so that an element counts as a child of the nearest ancestor
 * that is not a host (through up to {@link MAX_DEPTH} hosts), and its position is the one among all the elements
 * of that ancestor. A host that draws nothing does not count, as a component that renders nothing in Vue leaves no
 * element behind; such hosts carry `data-void` (`src/app/core/void-hosts.ts`). What is added sits in `:where()`, so the
 * specificity stays the same.
 *
 * What a `:has()` may ask for: names, attributes and states, and positions. With a bare `*` or a `:not()` in one of them
 * anywhere in the style sheet, every element that comes or goes makes the browser look at all elements around it again,
 * up to the whole page.
 *
 * Limits: `:nth-child(n)` past the first, and the `-of-type` pseudos, expect one root element per host. "The first of
 * these" takes a host for one of them. `a + b` and `a ~ b` have to stand in the same template: a `peer`, a callout's icon.
 * `:empty` does not see text that stands beside a host that draws nothing.
 */

const MAX_DEPTH = 5;
const HOST = '[data-host]';
/** A host as a link in a chain: no specificity. */
const LINK = `:where(${HOST})`;
/** A host that draws nothing, and what has a place among its siblings: everything else. */
const DRAWN = ':where(:not([data-void]))';

/* ---------- Reading a selector ---------- */

const CLOSING = { '(': ')', '[': ']' };

/** The index after the escape that starts at `i`: `\:` or `\32 ` (a hex escape takes the space after it). */
function skipEscape(text, i) {
  const hex = /^\\[0-9a-f]{1,6}\s?/i.exec(text.slice(i, i + 9));
  return i + (hex ? hex[0].length : 2);
}

/** The index after the bracket or parenthesis that opens at `i`. */
function skipBlock(text, i) {
  const close = CLOSING[text[i]];
  for (i++; i < text.length;) {
    const char = text[i];
    if (char === close) return i + 1;
    if (char === '\\') i = skipEscape(text, i);
    else if (char === '"' || char === "'") i = text.indexOf(char, i + 1) + 1 || text.length;
    else if (char in CLOSING) i = skipBlock(text, i);
    else i++;
  }
  return i;
}

/** The index after the name (with its escapes) that starts at `i`. */
function skipName(text, i) {
  while (i < text.length && !/[\s>+~.#:[\](),*]/.test(text[i])) i = text[i] === '\\' ? skipEscape(text, i) : i + 1;
  return i;
}

export function splitSelectors(list) {
  const parts = [];
  let start = 0;
  for (let i = 0; i < list.length;) {
    if (list[i] === '\\') i = skipEscape(list, i);
    else if (list[i] in CLOSING) i = skipBlock(list, i);
    else if (list[i] === ',') {
      parts.push(list.slice(start, i).trim());
      start = ++i;
    } else i++;
  }
  return [...parts, list.slice(start).trim()];
}

/**
 * A complex selector as its compounds, each with the combinator before it ('' for the first one).
 * A compound is a list of simple selectors; a pseudo-class with arguments also has `name` and `args`.
 */
function parse(selector) {
  const compounds = [];
  let combinator = '';
  let simple = [];
  const endCompound = () => {
    if (simple.length) compounds.push({ combinator, simple });
    if (simple.length) combinator = ' ';
    simple = [];
  };
  for (let i = 0; i < selector.length;) {
    const start = i;
    const char = selector[i];
    if (/\s/.test(char)) {
      endCompound();
      i++;
    } else if (char === '>' || char === '+' || char === '~') {
      endCompound();
      combinator = char;
      i++;
    } else if (char === '[') {
      i = skipBlock(selector, i);
      simple.push({ text: selector.slice(start, i) });
    } else if (char === ':') {
      i = skipName(selector, selector[i + 1] === ':' ? i + 2 : i + 1);
      const name = selector.slice(start, i);
      if (selector[i] === '(') {
        const open = i;
        i = skipBlock(selector, i);
        simple.push({ text: selector.slice(start, i), name, args: selector.slice(open + 1, i - 1).trim() });
      } else simple.push({ text: name, name });
    } else if (char === '*') simple.push({ text: selector[i++] });
    else {
      i = skipName(selector, i + 1);
      simple.push({ text: selector.slice(start, i) });
    }
  }
  endCompound();
  return compounds;
}

/* ---------- Positions ---------- */

const chain = depth => ` > ${LINK}`.repeat(depth);
/** The numbers of hosts there may be on the way: 0 (or `from`) to `max`. */
const depths = (from = 0, max = MAX_DEPTH) => Array.from({ length: max + 1 - from }, (_, i) => i + from);

/** The first and the last drawn child of its parent. */
export const FIRST_DRAWN = edgeOf('nth-child');
export const LAST_DRAWN = edgeOf('nth-last-child');

/** Holds for an element whose hosts, if any, all pass `test`. */
const hostsPass = (test) => {
  const failing = `${HOST}:not(${test})`;
  return `:where(:not(:is(${depths(1).map(depth => failing + ` > ${HOST}`.repeat(depth - 1)).join()}) > *))`;
};

/**
 * The first (`nth-child`) or last (`nth-last-child`) among the siblings that are drawn, or among those `filter` matches.
 * A host that draws something counts as a match.
 */
function edgeOf(edge, filter) {
  return `:${edge}(1 of ${filter ? `:is(${filter}:not(${LINK}),:where(${HOST}:not([data-void])))` : DRAWN})`;
}

/** The pseudos that can be asked of an element and, all the same, of each host around it. */
const EDGES = {
  ':first-child': FIRST_DRAWN,
  ':last-child': LAST_DRAWN,
  ':only-child': `${FIRST_DRAWN}:where(${LAST_DRAWN})`,
  ':first-of-type': ':first-of-type',
  ':last-of-type': ':last-of-type',
};

/** `article:last-of-type` is the last among the articles. */
const TYPE_EDGES = { ':first-of-type': 'nth-child', ':last-of-type': 'nth-last-child' };

/** Any other position is the outermost host's, for an element that is alone in it. */
function nthChild(name, position) {
  const alone = EDGES[':only-child'];
  const placed = `${name}(${position} of ${DRAWN}):where(:not(${HOST} > *))`;
  const inHosts = depths(1).map(depth => `${HOST}${placed}${` > ${HOST}${alone}`.repeat(depth - 1)} > ${alone}`);
  return `:is(${placed},:nth-child(n):where(${inHosts.join()}))`;
}

function rewriteSimple(part, inHas, tag) {
  const edge = tag && part.name in TYPE_EDGES ? edgeOf(TYPE_EDGES[part.name], tag) : EDGES[part.name];
  if (edge) return edge + hostsPass(edge);
  switch (part.name) {
    case ':empty': return inHas ? part.text : `:is(:empty,:nth-child(n):where(:has(> ${HOST}):not(:has(> ${FIRST_DRAWN}))))`;
    case ':nth-child':
    case ':nth-last-child': {
      const [, position, filter] = /^(.*?)(?:\s+of\s+(.*))?$/s.exec(part.args);
      if (position === 'n') return part.text;
      if (position === '1') {
        const test = edgeOf(part.name.slice(1), filter && rewriteList(filter, inHas));
        return test + hostsPass(test);
      }
      return filter ? part.text : nthChild(part.name, position);
    }
    case ':has': return rewriteHas(splitSelectors(part.args));
    case ':is':
    case ':where':
    case ':not': return `${part.name}(${rewriteList(part.args, inHas)})`;
    default: return part.text;
  }
}

/* ---------- Combinators ---------- */

const PSEUDO_ELEMENT = /^::|^:(before|after|first-line|first-letter)$/;

/** Whether a part asks for the element's position, which is dear: every sibling has to be looked into. */
const asksPosition = part => part.name in EDGES || /:(?:first|last|only|nth)-/.test(part.text);

/**
 * One compound. The browser tests its parts from left to right and stops at the first that fails, so the cheap ones
 * come first: names and attributes, then `condition` (what stands above the element), then its position.
 */
function rewriteCompound({ simple }, inHas, condition = '') {
  const end = simple.findIndex(part => PSEUDO_ELEMENT.test(part.text));
  const element = end < 0 ? simple : simple.slice(0, end);
  const pseudo = end < 0 ? [] : simple.slice(end);
  const tag = /^[a-z]/i.test(simple[0].text) ? simple[0].text : undefined;
  const text = parts => parts.map(part => rewriteSimple(part, inHas, tag)).join('');
  const positions = element.filter(asksPosition);
  return `${text(element.filter(part => !positions.includes(part)))}${condition}${text(positions)}${text(pseudo)}`;
}

/** The selector from its left end to each compound, one after the other. */
function rewriteComplex(selector, inHas) {
  return parse(selector).reduce((before, compound) => {
    if (compound.combinator !== '>') {
      const gap = compound.combinator.trim() ? ` ${compound.combinator} ` : compound.combinator;
      return before + gap + rewriteCompound(compound, inHas);
    }
    const parents = depths().map(depth => before + chain(depth));
    return compound.simple.some(asksPosition)
      ? rewriteCompound(compound, inHas, `:is(${parents.map(parent => `${parent} > *`).join()})`)
      : `:is(${parents.join()}) > ${rewriteCompound(compound, inHas)}`;
  }, '');
}

/**
 * An argument of `:has()`. It starts with a combinator, which `:is()` cannot hold, so each number of hosts on the way
 * is spelled out; an edge that is asked of an element is asked of the hosts on its way too.
 */
function rewriteRelative(selector) {
  return parse(selector).reduce((before, { combinator, simple }) => {
    if (combinator !== '>') {
      const gap = combinator.trim() ? ` ${combinator} ` : ' ';
      return before.map(path => path + gap + rewriteCompound({ simple }, true));
    }
    const element = simple.map(part => EDGES[part.name] ?? rewriteSimple(part, true)).join('');
    const edges = simple.map(part => EDGES[part.name] ?? '').join('');
    const host = ` > ${LINK}${edges && `:where(${edges})`}`;
    return before.flatMap(path => depths().map(depth => `${path}${host.repeat(depth)} > ${element}`));
  }, ['']).map(path => path.trim());
}

/** "Has an empty one" cannot be asked through hosts, so it becomes "has one, and none has a drawn child". */
function rewriteHas(args) {
  const paths = args.flatMap(rewriteRelative);
  if (!args.every(arg => arg.endsWith(':empty'))) return `:has(${paths.join()})`;
  const holders = paths.map(path => path.slice(0, -':empty'.length));
  return `:has(${holders.map(path => `${path}:nth-child(n)`).join()}):where(:not(:has(${holders.map(path => `${path} > ${FIRST_DRAWN}`).join()})))`;
}

const rewriteList = (list, inHas) => splitSelectors(list).map(selector => rewriteComplex(selector, inHas)).join();

const STRUCTURAL = /[>+~]|:(?:first|last|only|nth)-|:empty/;

export function seeThroughHosts(selector) {
  return STRUCTURAL.test(selector.replace(/\\./g, '')) ? rewriteComplex(selector, false) : selector;
}

const isInUtilities = (rule) => {
  for (let node = rule.parent; node; node = node.parent) {
    if (node.type === 'atrule' && node.name === 'layer' && node.params === 'utilities') return true;
  }
  return false;
};

/** @type {import('postcss').PluginCreator<never>} */
const plugin = () => ({
  postcssPlugin: 'see-through-hosts',
  OnceExit(root) {
    root.walkRules((rule) => {
      if (isInUtilities(rule)) rule.selectors = splitSelectors(rule.selector).map(seeThroughHosts);
    });
  },
});
plugin.postcss = true;

export default plugin;
