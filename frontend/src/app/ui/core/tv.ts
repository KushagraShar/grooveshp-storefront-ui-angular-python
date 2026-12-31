/** Class building for the UI components: tailwind-variants, plus a "replace" form (a function given as a class). */
import { cnMerge, createTV } from 'tailwind-variants';

export type ClassReplacer = (defaults: string) => string;
export type ClassValue = string | null | undefined | false | 0 | ClassReplacer | Record<string, unknown> | ClassValue[];

export type SlotProps = { class?: ClassValue; [variant: string]: unknown };
export type SlotClass = (props?: SlotProps) => string;

const CONFIG = { twMerge: true } as const;
const baseTv = createTV(CONFIG);

function findReplacer(value: unknown): ClassReplacer | undefined {
  if (typeof value === 'function') return value as ClassReplacer;
  if (Array.isArray(value)) {
    for (let i = value.length - 1; i >= 0; i--) {
      const replacer = findReplacer(value[i]);
      if (replacer) return replacer;
    }
  }
  return undefined;
}

function plainClasses(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(plainClasses);
  if (typeof value === 'object' && value !== null) return Object.entries(value).filter(([, on]) => on).map(([name]) => name);
  return typeof value === 'string' && value ? [value] : [];
}

const merge = (...classes: unknown[]): string => cnMerge(...(classes as string[]))(CONFIG) ?? '';

/** Joins class values (strings, arrays, `{ name: condition }`), without merging. */
export function cx(...values: unknown[]): string {
  return plainClasses(values).join(' ');
}

/** How many results one slot keeps: the render server lives long, and classes can come from a store's own content. */
const REMEMBERED_CLASSES = 500;

function wrapSlot(slot: (props: object) => string | undefined): SlotClass {
  const memo = new Map<string, string>();
  return (props = {}) => {
    const replacer = findReplacer(props.class);
    const plain = plainClasses(props.class);
    if (replacer) return merge(replacer(slot({ ...props, class: undefined }) ?? ''), ...plain);
    const normalised = { ...props, class: plain.join(' ') || undefined };
    const key = JSON.stringify(normalised);
    let result = memo.get(key);
    if (result === undefined) {
      if (memo.size >= REMEMBERED_CLASSES) memo.clear();
      memo.set(key, result = slot(normalised) ?? '');
    }
    return result;
  };
}

/** A slot that a store's design replaces with a function is resolved against the theme's own classes first. */
function resolveReplacers(theme: ThemeLike, overrides: ThemeLike): { theme: ThemeLike; overrides: ThemeLike } {
  const replaced = Object.entries(overrides.slots ?? {}).filter(([, value]) => typeof value === 'function');
  if (!replaced.length) return { theme, overrides };
  const themeSlots = { ...theme.slots };
  const slots = { ...overrides.slots };
  for (const [slot, replacer] of replaced) {
    slots[slot] = (replacer as ClassReplacer)(merge(themeSlots[slot]));
    themeSlots[slot] = '';
  }
  return { theme: { ...theme, slots: themeSlots }, overrides: { ...overrides, slots } };
}

export interface ThemeLike {
  base?: unknown;
  slots?: Record<string, unknown>;
  variants?: Record<string, Record<string, unknown>>;
  compoundVariants?: readonly unknown[];
  defaultVariants?: Record<string, unknown>;
}

type SlotNames<T> = (T extends { slots: infer S } ? keyof S : never) | 'base';
export type ThemeSlots<T> = Record<SlotNames<T>, SlotClass>;

/** The class functions of a component, one per theme slot, for the given variants. `base` is always there. */
export function themeSlots<T>(theme: T, overrides: unknown, variants: Record<string, unknown>): ThemeSlots<T> {
  const resolved = resolveReplacers(theme as ThemeLike, (overrides ?? {}) as ThemeLike);
  const build = (baseTv as any)({ extend: resolved.theme, ...resolved.overrides });
  const result = build(variants);
  if (typeof result === 'string' || result === undefined) {
    return { base: wrapSlot(props => build({ ...variants, ...props })) } as ThemeSlots<T>;
  }
  return Object.fromEntries(Object.keys(result).map(slot => [slot, wrapSlot(result[slot])])) as ThemeSlots<T>;
}
