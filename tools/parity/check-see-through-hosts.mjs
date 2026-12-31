/**
 * Checks frontend/postcss/see-through-hosts.mjs in a real browser: every structural selector of a stylesheet must match
 * the same elements in a random tree as its rewritten form does in that tree with component hosts added.
 *
 *   node tools/parity/check-see-through-hosts.mjs <stylesheet.css> <folder with playwright-core> [rounds]
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { seeThroughHosts, splitSelectors } from '../../frontend/postcss/see-through-hosts.mjs';

const [stylesheet, playwrightHome, rounds = '40'] = process.argv.slice(2);
const postcss = createRequire(new URL('../../frontend/package.json', import.meta.url))('postcss');
const { chromium } = createRequire(resolve(playwrightHome, 'package.json'))('playwright-core');

const selectors = new Set();
postcss.parse(readFileSync(stylesheet, 'utf8')).walkAtRules('layer', (layer) => {
  if (layer.params === 'utilities') layer.walkRules(rule => splitSelectors(rule.selector).forEach(one => selectors.add(one)));
});
const pairs = [...selectors]
  .map(selector => selector.replace(/::?(before|after|marker|-webkit-details-marker)$/, '').replace(/:(hover|focus-visible|active)/g, '.is-$1'))
  .map(original => ({ original, rewritten: seeThroughHosts(original) }))
  .filter(({ original, rewritten }) => original !== rewritten);

function compare({ pairs, rounds }) {
  let seed = 7;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const chance = share => random() < share;
  const pick = list => list[Math.floor(random() * list.length)];

  /** What a selector asks for: its elements are made of that, so that it matches often. */
  function vocabulary(selector) {
    const names = selector.replace(/\\[0-9a-f]{1,6}\s|\\./gi, escape => '_'.repeat(escape.length));
    const classes = [...names.matchAll(/\.[\w-]+/g)].map(match => CSS.escape && unescapeName(selector.slice(match.index + 1, match.index + match[0].length)));
    const attributes = [...names.matchAll(/\[([\w-]+)(?:=["']?([\w-]*)["']?)?\]/g)].map(match => [match[1], match[2] ?? '']);
    const tags = [...names.matchAll(/(?<![\w.:#[=-])(a|h[1-6]|p|code|pre|div|span|section|article|button|input|img|ul|li|nav|mark|tr|td|th|strong)(?![\w-])/g)].map(match => match[1]);
    return { classes: [...new Set(classes)], attributes, tags: [...new Set([...tags, 'b', 'div'])] };
  }
  const unescapeName = name => name.replace(/\\([0-9a-f]{1,6})\s?|\\(.)/gi, (_, hex, char) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : char));

  let ids = 0;
  function tree(words, depth) {
    const node = { id: ++ids, tag: pick(words.tags), classes: words.classes.filter(() => chance(0.45)), attributes: words.attributes.filter(() => chance(0.4)), children: [] };
    if (depth > 0) for (let n = Math.floor(random() * 4); n > 0; n--) node.children.push(tree(words, depth - 1));
    return node;
  }
  function element(node) {
    const made = document.createElement(node.tag);
    made.dataset.id = node.id;
    node.classes.forEach(name => made.classList.add(name));
    node.attributes.forEach(([name, value]) => made.setAttribute(name, value));
    return made;
  }
  const host = (...children) => {
    const made = document.createElement('x-host');
    made.dataset.host = '';
    made.append(...children);
    return made;
  };
  const emptyHost = nested => (nested && chance(0.3) ? host(host()) : host());
  function plain(node) {
    const made = element(node);
    made.append(...node.children.map(plain));
    return made;
  }
  /** The same tree with hosts: up to three around an element, or one around several, and hosts that draw nothing. */
  function hosted(node, { maxDepth, fragments, voids, typed }) {
    const made = element(node);
    const shared = fragments && node.children.length > 1 && chance(0.3);
    const children = node.children.map((child) => {
      let wrapped = hosted(child, { maxDepth, fragments, voids, typed });
      const depth = typed ? child.tag.length % 3 : Math.floor(random() * (maxDepth + (shared ? 0 : 1)));
      for (let n = 0; n < depth; n++) wrapped = host(...(voids && chance(0.2) ? [emptyHost(voids === 'nested')] : []), wrapped);
      return typed && depth ? retagged(wrapped, child.tag) : wrapped;
    });
    const placed = children.flatMap(child => (voids && chance(0.15) ? [emptyHost(voids === 'nested'), child] : [child]));
    if (voids && placed.length && chance(0.1)) placed.push(emptyHost(voids === 'nested'));
    made.append(...(shared ? [host(...placed)] : placed));
    return made;
  }
  /** A host of a component of its own: one per kind of element, as in a real page. */
  function retagged(wrapped, tag) {
    const made = document.createElement(`x-${tag}`);
    made.dataset.host = '';
    made.append(...wrapped.childNodes);
    return made;
  }
  const matches = (root, selector) => [root, ...root.querySelectorAll(':not([data-host])')].filter(one => one.matches(selector)).map(one => Number(one.dataset.id)).sort((a, b) => a - b).join();

  const report = { failures: [], invalid: [], matched: 0 };
  for (const { original, rewritten } of pairs) {
    const words = vocabulary(original);
    // What the plugin's own comment says it is limited to.
    const typed = /:(first|last)-of-type/.test(original.replace(/\\./g, '_'));
    const siblingSteps = original.replace(/\\./g, '_').match(/[+~]/g)?.length ?? 0;
    const options = {
      typed,
      maxDepth: siblingSteps > 1 ? 1 : 3,
      voids: siblingSteps < 2 && !typed && (original.includes(':has(') ? 'plain' : 'nested'),
      fragments: !typed && !/nth-child\([^1n]/.test(original),
    };
    let everMatched = false;
    try {
      for (let round = 0; round < rounds; round++) {
        const data = tree(words, 3);
        const flat = plain(data);
        const wrapped = hosted(data, options);
        const expected = matches(flat, original);
        const actual = matches(wrapped, rewritten);
        if (expected) everMatched = true;
        if (expected === actual) continue;
        report.failures.push({ original, expected, actual, flat: flat.outerHTML.slice(0, 700), wrapped: wrapped.outerHTML.slice(0, 1500) });
        break;
      }
    } catch (error) {
      report.invalid.push(`${original}: ${error.message.slice(0, 200)}`);
    }
    if (everMatched) report.matched++;
  }
  return report;
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><title>check</title>');
const report = await page.evaluate(compare, { pairs, rounds: Number(rounds) });
await browser.close();

console.log(`${pairs.length} structural selectors, ${report.matched} of them matched something, ${report.failures.length} differ, ${report.invalid.length} invalid`);
report.invalid.slice(0, 5).forEach(line => console.log('invalid', line));
report.failures.slice(0, Number(process.env.SHOW ?? 3)).forEach(failure => console.log(JSON.stringify(failure, null, 1)));
process.exitCode = report.failures.length || report.invalid.length ? 1 : 0;
