import { Component } from '@angular/core';
import { useHead } from '@core/head';
import { UiButton } from '@ui/button/button';
import { UiSlot } from '@ui/core/slot';
import { UiSlideover } from '@ui/slideover/slideover';
import { useAccessibilityPreferences } from '@app/composables/use-accessibility-preferences';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { accessibilityHeadScript } from '@app/utils/accessibility-preferences';
import type { AccessibilityToggle } from '@app/utils/accessibility-preferences';
import { MESSAGES } from './accessibility-toolbar.i18n';

const TOGGLES: Array<{ key: AccessibilityToggle; icon: string }> = [
  { key: 'contrast', icon: 'i-lucide-contrast' },
  { key: 'grayscale', icon: 'i-lucide-droplet-off' },
  { key: 'links', icon: 'i-lucide-underline' },
  { key: 'font', icon: 'i-lucide-type' },
  { key: 'spacing', icon: 'i-lucide-whole-word' },
  { key: 'motion', icon: 'i-lucide-circle-pause' },
];

/**
 * The accessibility toolbar: a round button with the universal-access
 * figure, fixed in the bottom corner, that opens a side panel of the
 * visitor's own display preferences — text size, high contrast,
 * grayscale, underlined links, a plain font, wider text spacing and no
 * motion. They are remembered in this browser
 * (`useAccessibilityPreferences`) and applied before the first paint by
 * the inline script this component puts in <head>.
 *
 * The panel is a dialog (`ui-slideover`): it takes focus, has a title for
 * its name, closes on Escape and gives focus back to the button. Every
 * preference is a toggle button that says whether it is on
 * (`aria-pressed`). Drawn by `ChromeSkipLink`, which every layout and
 * the error page open with, so the button is the second thing the keyboard
 * meets and every page, checkout and sign-in included, keeps the visitor's
 * preferences.
 */
@Component({
  selector: 'app-chrome-accessibility-toolbar',
  imports: [UiButton, UiSlideover, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './accessibility-toolbar.html',
})
export class ChromeAccessibilityToolbar {

  protected readonly TOGGLES = TOGGLES;

  protected readonly i18n = useStoreI18n('components/Chrome/AccessibilityToolbar', MESSAGES);

  protected readonly accessibilityPreferences = useAccessibilityPreferences();

  constructor() {
    useHead({
      script: [{ key: 'a11y-preferences', innerHTML: accessibilityHeadScript(), tagPriority: 'critical' }],
    });
  }
}
