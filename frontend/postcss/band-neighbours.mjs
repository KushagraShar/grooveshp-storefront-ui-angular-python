/**
 * PostCSS plugin: `<lower>:--right-under(<upper>)`, the band `<lower>` that comes right after the band `<upper>`.
 *
 * A section draws its band inside the hosts of several components, so neither band is a sibling of the other: their
 * outermost hosts are. "The last thing this element draws is a band" and "the first thing it draws is a band" have to
 * be spelled for every number of elements on the way, which is what this does. Between the two there may be elements that
 * draw nothing: a host, or the box of a section without content. A spacer is `aria-hidden` and counts.
 */
import { FIRST_DRAWN, LAST_DRAWN, splitSelectors } from './see-through-hosts.mjs';

/** The elements there may be between a list of sections and the band one of them draws. */
const MAX_DEPTH = 8;

/** The sections without content there may be between two bands. */
const MAX_VOID = 5;

const depths = Array.from({ length: MAX_DEPTH }, (_, depth) => depth);

/** What may stand around a band. Not `*`: see `see-through-hosts.mjs` on what a `:has()` may ask for. */
const AROUND = ':where([data-host], div)';

/** An element whose last drawn descendant, at some depth, is `band`. */
const endsWith = (band) =>
  depths.map((depth) => `:has(> ${`${AROUND}${LAST_DRAWN} > `.repeat(depth)}${band}${LAST_DRAWN})`).join(',\n  ');

/** `band` as the first thing an element right after `&` draws, or as that element. */
const startsWith = (band) =>
  [`& + ${band}`, ...depths.map((depth) => `& + * > ${`*${FIRST_DRAWN} > `.repeat(depth)}${band}${FIRST_DRAWN}`)].join(',\n    ');

const VOID = `:is([data-void], :not([aria-hidden]):is(:empty, :has(> [data-void]):not(:has(> ${FIRST_DRAWN}))))`;

/** The band above, or the last of the elements after it that draw nothing. */
const LAST_BEFORE = Array.from({ length: MAX_VOID + 1 }, (_, count) => `&${` + ${VOID}`.repeat(count)}`).join(', ');

const RIGHT_UNDER = /^(.+):--right-under\((.+)\)$/s;

/** The rule's selectors one by one: Tailwind writes a list of them with a pseudo-class it does not know as one `:is()`. */
function selectorsOf(rule) {
  const list = splitSelectors(/^:is\((.+)\)$/s.exec(rule.selector)?.[1] ?? '');
  return list.every((selector) => RIGHT_UNDER.test(selector)) ? list : splitSelectors(rule.selector);
}

/** @type {import('postcss').PluginCreator<never>} */
const plugin = () => ({
  postcssPlugin: 'band-neighbours',
  OnceExit(root, { Rule }) {
    root.walkRules(/:--right-under\(/, (rule) => {
      for (const selector of selectorsOf(rule)) {
        const [, lower, upper] = RIGHT_UNDER.exec(selector);
        const above = new Rule({ selector: `:is(\n  ${upper},\n  ${endsWith(upper)}\n)`, source: rule.source });
        const between = new Rule({ selector: LAST_BEFORE, source: rule.source });
        above.append(between);
        between.append(rule.clone({ selector: startsWith(lower) }));
        rule.before(above);
      }
      rule.remove();
    });
  },
});
plugin.postcss = true;

export default plugin;
