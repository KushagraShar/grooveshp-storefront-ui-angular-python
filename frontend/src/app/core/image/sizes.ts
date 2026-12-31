import type { ImageModifiers } from './providers';

/** The widths behind the names `sizes` may use: `"sm:100vw md:640px"`. */
export const IMAGE_SCREENS = {
  sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536, xs: 320, xxl: 1536,
} as const satisfies Readonly<Record<string, number>>;

const DEFAULT_DENSITIES: readonly number[] = [1, 2];

/** `"320px"` and `320` as a number; anything else is no size. */
export function parseSize(size: string | number | undefined): number | undefined {
  if (typeof size === 'number') return size;
  return size && /^\d+$/.test(size.replace('px', '')) ? Number.parseInt(size, 10) : undefined;
}

/** `"100vw md:50vw"` by screen. A size without one is for the narrowest. */
function parseSizes(sizes: string | Readonly<Record<string, string | number>>): Record<string, string> {
  if (typeof sizes !== 'string') return Object.fromEntries(Object.entries(sizes).map(([screen, size]) => [screen, String(size)]));
  return Object.fromEntries(sizes.split(/[\s,]+/).filter(Boolean).map((entry) => {
    const parts = entry.split(':');
    return parts.length === 2 ? [parts[0]!.trim(), parts[1]!.trim()] : ['1px', parts[0]!.trim()];
  }));
}

/** `"x1 x2"` as numbers. */
function parseDensities(densities: string | undefined): readonly number[] {
  if (!densities?.trim()) return DEFAULT_DENSITIES;
  const parsed = densities.trim().split(' ').map(density => Number.parseInt(density.replace('x', ''), 10)).filter(Boolean);
  if (!parsed.length) throw new Error('`densities` must not be empty, configure to `1` to render regular size only (DPR 1.0)');
  return [...new Set(parsed)];
}

interface Variant {
  /** The size as the page draws it: `50vw` or `320px`. */
  size: string;
  screenWidth: number;
  width: number;
  height: number | undefined;
}

function sizeVariant(screen: string, size: string, height: number | undefined, ratio: number): Variant | undefined {
  const screenWidth = (IMAGE_SCREENS as Readonly<Record<string, number>>)[screen] || Number.parseInt(screen, 10);
  const isFluid = size.endsWith('vw');
  const given = !isFluid && /^\d+$/.test(size) ? `${size}px` : size;
  const amount = Number.parseInt(given, 10);
  if ((!isFluid && !given.endsWith('px')) || !screenWidth || !amount) return undefined;
  const width = isFluid ? Math.round((amount / 100) * screenWidth) : amount;
  return { size: given, screenWidth, width, height: ratio ? Math.round(width * ratio) : height };
}

/** Of neighbours that say the same, the last one stays. */
function withoutRepeats<T>(sorted: readonly T[], key: (entry: T) => unknown): T[] {
  return sorted.filter((entry, i) => i === sorted.length - 1 || key(entry) !== key(sorted[i + 1]!));
}

export interface ImageSizesInput {
  modifiers: ImageModifiers;
  sizes?: string | Readonly<Record<string, string | number>>;
  densities?: string;
}

export interface ImageSizes {
  sizes: string | undefined;
  srcset: string;
  /** The largest picture of the set, for a browser that reads neither. */
  src: string | undefined;
}

/** The `sizes`, `srcset` and `src` of an `<img>`. `address` gives the picture of a width and a height. */
export function imageSizes(input: ImageSizesInput, address: (size: Pick<ImageModifiers, 'width' | 'height'>) => string): ImageSizes {
  const width = parseSize(input.modifiers.width);
  const height = parseSize(input.modifiers.height);
  const ratio = width && height ? height / width : 0;
  const densities = parseDensities(input.densities);
  const given = Object.entries(input.sizes ? parseSizes(input.sizes) : {});
  const pictures = (at: { width?: number | string; height?: number | string }, density: number) => address({
    width: at.width ? Number(at.width) * density : undefined,
    height: at.height ? Number(at.height) * density : undefined,
  });

  if (!given.length) {
    // One size on the page, a picture for each kind of display.
    const set = [...densities].sort((a, b) => a - b).map(density => ({ density, src: pictures(input.modifiers, density) }));
    return { sizes: undefined, srcset: set.map(({ src, density }) => `${src} ${density}x`).join(', '), src: set.at(-1)?.src };
  }

  const variants = given.map(([screen, size]) => sizeVariant(screen, size, height, ratio)).filter(variant => variant !== undefined);
  const rules = withoutRepeats([...variants].sort((a, b) => a.screenWidth - b.screenWidth), rule => rule.screenWidth);
  const set = withoutRepeats(
    variants
      .flatMap(variant => densities.map(density => ({ width: variant.width * density, src: pictures(variant, density) })))
      .sort((a, b) => a.width - b.width),
    picture => picture.width,
  );
  return {
    // Each size holds up to the next screen, and the last from there on.
    sizes: rules.map((rule, i) => (i + 1 < rules.length ? `(max-width: ${rules[i + 1]!.screenWidth - 1}px) ${rule.size}` : rule.size)).join(', ') || undefined,
    srcset: set.map(({ src, width: w }) => `${src} ${w}w`).join(', '),
    src: set.at(-1)?.src,
  };
}
