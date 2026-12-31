import type { UiConfig, UiTheme } from '@core/app-config';

export type { UiTheme };

type ThemeNode = Record<string, unknown>;

const isThemeNode = (value: unknown): value is ThemeNode =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isClassValue = (value: unknown): value is string | unknown[] => typeof value === 'string' || Array.isArray(value);

/**
 * One class string, base first. Never an array: in a component with
 * slots, tailwind-variants reads an object-typed VARIANT value as a
 * per-slot map, so `size: { '3xl': [base, overlay] }` resolved to no
 * classes at all — the chip lost its size, the base theme's included.
 */
const joinClasses = (...values: unknown[]): string =>
  values
    .flat(Infinity)
    .filter((value): value is string => typeof value === 'string' && value !== '')
    .join(' ');

/**
 * Keys whose values are settings rather than classes: an overlay
 * replaces them instead of joining them.
 *
 * `colors` maps a semantic colour to a palette name and `icons` maps an
 * icon slot to an icon name — joining two of either would produce a
 * name that does not exist.
 */
const SETTING_KEYS = new Set(['colors', 'icons']);

function mergeNode(base: unknown, overlay: unknown, key: string): unknown {
  if (overlay === undefined) return base;
  // Appended, so an overlay's compound variant is applied after — and
  // therefore wins over — the base's for the same conditions.
  if (key === 'compoundVariants') {
    return [...(Array.isArray(base) ? base : []), ...(overlay as unknown[])];
  }
  // Variant names, not classes: the overlay's choice replaces the base's.
  if (key === 'defaultVariants') {
    return { ...(isThemeNode(base) ? base : {}), ...(overlay as ThemeNode) };
  }
  // Two class lists are kept together; tailwind-merge resolves the
  // conflicts when the component renders, the overlay's classes last.
  if (isClassValue(base) && isClassValue(overlay)) {
    return joinClasses(base, overlay);
  }
  if (isThemeNode(base) && isThemeNode(overlay)) {
    const merged: ThemeNode = { ...base };
    for (const [childKey, childValue] of Object.entries(overlay)) {
      merged[childKey] = mergeNode(base[childKey], childValue, childKey);
    }
    return merged;
  }
  // A slot written as a function replaces its classes outright (the
  // "replace" form), and a value the base never had is new.
  return overlay;
}

/**
 * The look `ui` with a design's component theme laid over it, the way a
 * second configuration layer would stack on the first:
 *
 * - class strings and lists are joined into one string, the overlay's
 *   last, so tailwind-merge lets them win a conflict without dropping
 *   the base's other classes (the `tap-press` pressed state, the
 *   contrast fixes);
 * - `compoundVariants` are appended after the base's;
 * - `defaultVariants`, `colors` and `icons` entries are replaced.
 *
 * `ui` itself stays as it is: on the server every store's pages start from it.
 */
export function withUiTheme(ui: UiConfig, overlay: UiTheme): UiConfig {
  const themed: UiConfig = { ...ui };
  for (const [component, theme] of Object.entries(overlay)) {
    themed[component] = SETTING_KEYS.has(component)
      ? { ...(isThemeNode(ui[component]) ? ui[component] : {}), ...(theme as ThemeNode) }
      : mergeNode(ui[component], theme, component);
  }
  return themed;
}
