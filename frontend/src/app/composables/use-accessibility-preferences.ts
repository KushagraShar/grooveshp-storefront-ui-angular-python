import { computed } from '@angular/core';
import { useState } from '@core/app-context';
import { onMounted } from '@core/lifecycle';
import { isClient } from '@core/platform';
import { asReadonly } from '@core/reactivity';
import {
  ACCESSIBILITY_DEFAULTS,
  ACCESSIBILITY_STORAGE_KEY,
  ACCESSIBILITY_TEXT_SCALES,
  accessibilityClasses,
  parseAccessibilityPreferences,
} from '@app/utils/accessibility-preferences';
import type { AccessibilityPreferences, AccessibilityToggle } from '@app/utils/accessibility-preferences';

/**
 * The visitor's accessibility preferences, set from the toolbar
 * (`components/chrome/accessibility-toolbar.ts`): kept in this browser's
 * localStorage and applied as classes on <html>, which
 * `src/styles/accessibility.css` turns into styles.
 *
 * The page is cached and identical for every visitor, so the server
 * cannot know them. `accessibilityHeadScript()` applies the stored classes
 * from the document's <head>, before the first paint; this composable
 * reads the same storage after mount and keeps both in step.
 */
export function useAccessibilityPreferences() {
  const preferences = useState<AccessibilityPreferences>('a11y-preferences', () => ({ ...ACCESSIBILITY_DEFAULTS }));

  function apply(next: AccessibilityPreferences) {
    if (!isClient) return;
    const root = document.documentElement;
    for (const name of [...root.classList].filter((name) => name.startsWith('a11y-'))) {
      root.classList.remove(name);
    }
    root.classList.add(...accessibilityClasses(next));
    try {
      localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage refused (private mode, quota): the choice holds for this page.
    }
  }

  function update(change: Partial<AccessibilityPreferences>) {
    preferences.set({ ...preferences(), ...change });
    apply(preferences());
  }

  onMounted(() => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(ACCESSIBILITY_STORAGE_KEY);
    } catch {
      // Storage unavailable: the defaults stand.
    }
    preferences.set(parseAccessibilityPreferences(raw));
  });

  const textPercent = computed(() => ACCESSIBILITY_TEXT_SCALES[preferences().textScale] ?? 100);
  const canEnlarge = computed(() => preferences().textScale < ACCESSIBILITY_TEXT_SCALES.length - 1);
  const canShrink = computed(() => preferences().textScale > 0);
  const isDefault = computed(() => accessibilityClasses(preferences()).length === 0);

  return {
    preferences: asReadonly(preferences),
    textPercent,
    canEnlarge,
    canShrink,
    isDefault,
    toggle: (key: AccessibilityToggle) => update({ [key]: !preferences()[key] }),
    enlarge: () => canEnlarge() && update({ textScale: preferences().textScale + 1 }),
    shrink: () => canShrink() && update({ textScale: preferences().textScale - 1 }),
    reset: () => update({ ...ACCESSIBILITY_DEFAULTS }),
  };
}
