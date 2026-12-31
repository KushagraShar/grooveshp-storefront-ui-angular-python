import type { ResolvableHead } from 'unhead/types';
import { useAppConfig } from './app-config';
import { useHead } from './head';

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/** `--ui-color-primary-500: var(--color-red-500)` and so on: the palettes the design names, under the names styles use. */
function colorVariables(colors: Record<string, string>): string {
  const shades = Object.entries(colors).flatMap(([name, palette]) =>
    SHADES.map(shade => `--ui-color-${name}-${shade}: var(--color-${palette === 'neutral' ? 'old-neutral' : palette}-${shade});`));
  const accents = (shade: number) =>
    Object.keys(colors).filter(name => name !== 'neutral').map(name => `--ui-${name}: var(--ui-color-${name}-${shade});`);
  const rule = (selector: string, lines: string[]) => `  ${selector} {\n  ${lines.join('\n  ')}\n  }`;
  return `@layer theme {\n${[rule(':root, :host', shades), rule(':root, :host, .light', accents(500)), rule('.dark', accents(400))].join('\n')}\n}`;
}

/** Puts the design's colours into the document's head. */
export function setupColorVariables(): void {
  const config = useAppConfig();
  useHead({
    style: [{ id: 'nuxt-ui-colors', tagPriority: 'critical', innerHTML: () => colorVariables(config.ui.colors) }],
  } as ResolvableHead);
}
