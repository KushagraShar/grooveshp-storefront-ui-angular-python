import { Component, input, signal } from '@angular/core';
import { onDestroy, onMounted, setup } from '@core/lifecycle';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { UiNavigationMenu } from '@ui/navigation-menu/navigation-menu';
import { MobileOrTabletOnly } from '@app/components/mobile-or-tablet-only';
import { useBottomNavItems } from '@app/composables/use-bottom-nav-items';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './mobile-bottom-nav.i18n';

/**
 * Webside's phone tab bar: Home, Shop, Blog, Cart (with its count) and
 * Account, each only while its store feature is on. Search stays in the
 * header. The entries are the platform's (`useBottomNavItems`); webside
 * picks its tabs and its cart icon, the one its header and its buy
 * button use.
 *
 * A strip along the screen's bottom edge rather than the default design's
 * floating dock, and it docks as one (`data-dock` + `data-dock-flush`,
 * `src/styles/main.css`): it stands on the edge, or on the floating
 * funding strip (`--dock-edge`), is `--dock-tabbar-height` tall plus the
 * rest of the bottom inset it pads, and the sticky add-to-cart bar, the
 * assistant and the cookie notice stack on top of it at every width.
 */
@Component({
  selector: 'app-webside-mobile-bottom-nav',
  imports: [MobileOrTabletOnly, UiNavigationMenu, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './mobile-bottom-nav.html',
})
export class WebsideMobileBottomNav {
  readonly includeCart = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/variants/webside/MobileBottomNav', MESSAGES);
    const { items } = useBottomNavItems({
      tabs: ['home', 'shop', 'blog', 'cart', 'account'],
      icons: { cart: 'i-heroicons-shopping-cart' },
      accountAvatar: true,
      includeCart: this.includeCart(),
    });
    // Hide the bottom nav while the on-screen keyboard is open so it doesn't
    // eat the visible viewport. `visualViewport.height` shrinks when the
    // keyboard deploys (iOS & Android). Threshold 150px avoids toggling on
    // browser-chrome address-bar collapses.
    const keyboardOpen = signal(false);
    onMounted(() => {
      if (!window.visualViewport) return;
      const vv = window.visualViewport;
      const evaluate = () => {
        keyboardOpen.set(window.innerHeight - vv.height > 150);
      };
      vv.addEventListener('resize', evaluate);
      evaluate();
      onDestroy(() => vv.removeEventListener('resize', evaluate));
    });
    return { t, items, keyboardOpen };
  });
}
