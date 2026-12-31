import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { themeSlots } from './tv';
import type { ClassValue, ThemeSlots } from './tv';

/** Per-slot class overrides a caller passes as the `ui` input. */
export type UiOverrides = Readonly<Record<string, ClassValue>>;

/**
 * The themed class functions of a component: its theme file, the store design's overrides, and its current variants.
 * Call in a field initializer: `readonly styles = componentTheme('card', theme, () => ({ variant: this.variant() }))`.
 */
export function componentTheme<T>(
  name: string,
  theme: T,
  variants: () => Record<string, unknown> = () => ({}),
): Signal<ThemeSlots<T>> {
  const config = useAppConfig();
  return computed(() => themeSlots(theme, name.split('.').reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], config.ui), variants()));
}

/** Input transform: an input bound to `undefined` keeps its default, as an unset prop does. */
export function orDefault<T>(fallback: T): (value: T | undefined) => T {
  return value => (value === undefined ? fallback : value);
}

/** The colours a component's theme knows by name, those the store's design adds included. */
export function useThemeColors(name: string, theme: { variants: { color: object } }): Signal<ReadonlySet<string>> {
  const config = useAppConfig();
  return computed(() => {
    const own = config.ui[name] as { variants?: { color?: object } } | undefined;
    return new Set(Object.keys({ ...theme.variants.color, ...own?.variants?.color }));
  });
}
