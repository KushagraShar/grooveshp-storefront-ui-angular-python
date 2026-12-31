export type StyleValue = string | null | undefined | false | StyleValue[] | Readonly<Record<string, string | number | null | undefined | false>>;

const property = (name: string) => (name.startsWith('--') ? name : name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`));

/** A style written as an object, a list or text, as the text of a `style` attribute. */
export function styleText(style: unknown): string | undefined {
  const text = write(style as StyleValue);
  return text || undefined;
}

function write(style: StyleValue): string {
  if (!style) return '';
  if (typeof style === 'string') return style.trim().replace(/([^;])$/, '$1;');
  if (Array.isArray(style)) return style.map(write).join('');
  return Object.entries(style)
    .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
    .map(([name, value]) => `${property(name)}:${value};`)
    .join('');
}
