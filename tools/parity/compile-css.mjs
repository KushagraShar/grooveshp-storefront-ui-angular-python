/** Compiles a stylesheet of the frontend with the PostCSS plugins of `.postcssrc.json`, as the Angular build does. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const home = new URL('../../frontend/', import.meta.url);
const require = createRequire(home);

export async function compileCss(file = 'src/styles/main.css', { without = [] } = {}) {
  const postcss = require('postcss');
  const { plugins } = JSON.parse(readFileSync(new URL('.postcssrc.json', home), 'utf8'));
  const chain = Object.entries(plugins).filter(([name]) => !without.some(part => name.includes(part))).map(([name, options]) => {
    const plugin = require(name);
    return (plugin.default ?? plugin)(options);
  });
  process.chdir(fileURLToPath(home));
  const from = fileURLToPath(new URL(file, home));
  return (await postcss(chain).process(readFileSync(from, 'utf8'), { from })).css;
}
