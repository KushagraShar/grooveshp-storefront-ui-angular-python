import { Component, computed, ViewEncapsulation } from '@angular/core';
import { useColorMode } from '@core/color-mode';
import { useMounted } from '@core/lifecycle';
import { UiIcon } from '@ui/icon/icon';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './color-mode-toggle.i18n';

/**
 * The dark-theme switch of the «Εκ φύσεως Φυτειάς» header: one round
 * toggle button, `aria-pressed` while the dark theme is on, its name the
 * same in both states (the state is the pressed attribute, not a changing
 * label). The same button on the bar and in the phone menu: an icon, with
 * its name for assistive technology only.
 *
 * The site starts from the visitor's OS preference, which the server
 * cannot know, so the control renders on the client only. Its fallback is
 * the same size, so nothing moves when it arrives. A press stores an
 * explicit choice, the way `ui-color-mode-button` does.
 */
@Component({
  selector: 'app-chrome-variants-ekfyseosfyteias-color-mode-toggle',
  imports: [UiIcon],
  host: { 'data-host': '' },
  // The colours of this design, for as long as one of its components is on the page.
  styleUrl: '../../../../../styles/tenants/ekfyseosfyteias.css',
  encapsulation: ViewEncapsulation.None,
  templateUrl: './color-mode-toggle.html',
})
export class ChromeVariantsEkfyseosfyteiasColorModeToggle {
  protected readonly mounted = useMounted();

  protected readonly i18n = useStoreI18n('components/Chrome/variants/ekfyseosfyteias/ColorModeToggle', MESSAGES);

  private readonly colorMode = useColorMode();
  protected readonly dark = computed(() => this.colorMode.value() === 'dark');

  protected readonly toggle = () => {
    this.colorMode.preference.set(this.dark() ? 'light' : 'dark');
  };
}
