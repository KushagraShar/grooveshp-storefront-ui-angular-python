import { ColorTranslator } from 'colortranslator';

/** A colour as the picker lays it out: the hue in degrees, saturation and brightness in percent. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

/** What a text says of a colour in CSS. White, when it says none. */
export function toHsv(color: string): Hsv {
  try {
    const { H, S, L } = new ColorTranslator(color).HSLObject;
    const x = S * (L < 50 ? L : 100 - L);
    const v = L + x / 100;
    return { h: H, s: L === 0 ? S : (2 * x) / v, v };
  }
  catch {
    return { h: 0, s: 0, v: 100 };
  }
}

export function toHex({ h, s, v }: Hsv): string {
  const x = ((200 - s) * v) / 100;
  const S = x === 0 || x === 200 ? 0 : Math.round((s * v) / (x <= 100 ? x : 200 - x));
  return new ColorTranslator({ H: h, S, L: x / 2 }).HEX;
}
