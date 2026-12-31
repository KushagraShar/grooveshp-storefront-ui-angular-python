/**
 * Compares the frontend's global stylesheet with the one the original build served.
 *
 *   node tools/parity/compare-css.mjs <original entry.*.css> [--built <styles.css of an Angular build>] [--all] [--extra]
 *
 * Without `--built`, `src/styles/main.css` is compiled here, before component hosts are seen through. A built file has
 * been through that step (`frontend/postcss/see-through-hosts.mjs`), so the original goes through it as well.
 * Lists the rules that ours lacks (a class that no migrated file uses yet is expected among them) and those that say
 * something else. `--all` lists every one, `--extra` also what only ours has.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import seeThroughHosts, { splitSelectors } from '../../frontend/postcss/see-through-hosts.mjs';
import { compileCss } from './compile-css.mjs';

const require = createRequire(new URL('../../frontend/package.json', import.meta.url));
const postcss = require('postcss');
const lightningcss = require('lightningcss');

const { values: options, positionals: [originalFile] } = parseArgs({
  allowPositionals: true,
  options: { built: { type: 'string' }, all: { type: 'boolean' }, extra: { type: 'boolean' } },
});

/** Ours by design: the element around every component, and the neighbours of `band-ruled` spelled with it. */
const OWN_RULES = /data-host|\.band-ruled.*\+|\+.*\.band-ruled/;

/** Both sheets in one spelling, so that a difference in formatting or prefixing is not one. */
function normalise(css) {
  const { code } = lightningcss.transform({
    filename: 'sheet.css',
    code: Buffer.from(css),
    minify: true,
    errorRecovery: true,
    targets: { safari: (16 << 16) | (4 << 8), firefox: 128 << 16, chrome: 111 << 16 },
  });
  return postcss.parse(code.toString());
}

/** Every rule as `at-rules | selector` with its declarations. Web fonts come with each page, not with this sheet. */
function rulesOf(css) {
  const rules = new Map();
  const add = (key, node) => {
    const declarations = rules.get(key) ?? new Map();
    node.each((child) => {
      if (child.type === 'decl') declarations.set(child.prop, (child.value + (child.important ? '!important' : '')).replace(/\s+/g, ' ').replace(/,\s/g, ','));
    });
    rules.set(key, declarations);
  };
  const visit = (node, path) => node.each((child) => {
    if (child.type === 'atrule' && child.name === 'font-face') {
      if (!/url\(/.test(child.toString())) add(`@font-face ${child.nodes.find(one => one.prop === 'font-family')?.value}`, child);
    } else if (child.type === 'atrule' && child.name === 'property') add(`@property ${child.params}`, child);
    else if (child.type === 'atrule' && child.nodes) visit(child, [...path, `@${child.name} ${child.params}`]);
    else if (child.type === 'rule') splitSelectors(child.selector).forEach(selector => add([...path, selector].join(' | '), child));
  });
  visit(normalise(css), []);
  return rules;
}

const originalCss = readFileSync(originalFile, 'utf8');
const original = rulesOf(options.built ? postcss([seeThroughHosts()]).process(originalCss, { from: undefined }).css : originalCss);
const ours = rulesOf(options.built ? readFileSync(options.built, 'utf8') : await compileCss(undefined, { without: ['see-through-hosts'] }));

const missing = [];
const different = [];
for (const [key, declarations] of original) {
  if (OWN_RULES.test(key) && !options.built) continue;
  const mine = ours.get(key);
  if (!mine) {
    missing.push(key);
    continue;
  }
  const changes = [...new Set([...declarations.keys(), ...mine.keys()])]
    .filter(property => declarations.get(property) !== mine.get(property))
    .map(property => `    ${property}: ${declarations.get(property) ?? '(none)'}  ->  ${mine.get(property) ?? '(none)'}`);
  if (changes.length) different.push(`${key}\n${changes.join('\n')}`);
}
const extra = [...ours.keys()].filter(key => !original.has(key) && !OWN_RULES.test(key));

const print = (title, list) => {
  console.log(`\n${title}: ${list.length}`);
  list.slice(0, options.all ? undefined : 40).forEach(line => console.log(`  ${line.slice(0, 400)}`));
};
console.log(`original ${original.size} rules, ours ${ours.size}`);
print('different', different);
print('missing', missing);
if (options.extra) print('only ours', extra);
else console.log(`\nonly ours: ${extra.length}`);
process.exitCode = different.length ? 1 : 0;
