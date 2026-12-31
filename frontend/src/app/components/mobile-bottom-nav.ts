import { Component, computed, input, signal } from '@angular/core';
import { onDestroy, onMounted, setup } from '@core/lifecycle';
import { useUserSession } from '@core/session';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import type { ClassValue } from '@ui/core/tv';
import { UiNavigationMenu } from '@ui/navigation-menu/navigation-menu';
import type { NavigationMenuItem } from '@ui/navigation-menu/navigation-menu';
import { ChromeAccountSheet } from '@app/components/chrome/account-sheet';
import { useBottomNavItems } from '@app/composables/use-bottom-nav-items';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './mobile-bottom-nav.i18n';
import { MobileOrTabletOnly } from './mobile-or-tablet-only';

/**
 * The phone tab bar — a floating dock.
 *
 * Held 12px off the screen's edges and bottom (plus the device's safe
 * area), so the page reads under it rather than ending at a strip. The
 * active tab is an ink pill carrying its icon and label; the others are
 * icons whose label stays in the accessibility tree. The footer keeps
 * its last line clear of the dock with its own bottom padding.
 *
 * Styled from semantic tokens, so a tenant's surface and accent reach
 * it like every other piece of chrome.
 */
@Component({
  selector: 'app-mobile-bottom-nav',
  imports: [ChromeAccountSheet, MobileOrTabletOnly, UiNavigationMenu, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './mobile-bottom-nav.html',
})
export class MobileBottomNav {
  readonly includeCart = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/MobileBottomNav', MESSAGES);
    const { loggedIn } = useUserSession();
    // A signed-in shopper's Account tab opens the account sheet, which loads
    // the first time it is asked for and stays mounted after.
    const accountOpen = signal(false);
    const accountSheetRequested = signal(false);
    const { items } = useBottomNavItems({
      includeCart: this.includeCart(),
      onAccount: () => {
        accountSheetRequested.set(true);
        accountOpen.set(true);
      },
    });
    /**
     * Per-item classes, last in the merge, so they win over the variants.
     *
     * The icons keep their 46px; the active pill takes what is left of the bar
     * and no more (`min-w-0` on its item and its link): at its label's width,
     * five tabs would run the dock past a 360px screen.
     *
     * Where the dock is too narrow for the longest name, the active pill shows
     * its icon alone (the label `sr-only`, so the link keeps its accessible
     * name), by the dock's own width rather than the screen's. The dock's
     * content box must hold four 46px icons (184), the pill's padding, icon
     * and gap (16 + 16 + 20 + 8 = 60) and the longest label, «Αποθηκευμένα»
     * at 13px bold (92): 336px, 21rem, which is a 378px screen. Narrower, the
     * name would be cut; the pill's fill and `aria-current` still mark it.
     */
    const dockItems = computed<NavigationMenuItem[]>(() =>
      items().map((item) => ({
        ...item,
        class: item.active
          ? 'h-11.5 min-w-0 gap-2 rounded-2xl bg-inverted px-4 text-inverted'
          : 'size-11.5 justify-center rounded-2xl px-0 text-toned',
        ui: {
          item: item.active ? 'min-w-0' : 'shrink-0',
          linkLabel: item.active ? 'text-[0.8125rem] font-bold @max-[21rem]/dock:sr-only' : 'sr-only',
        },
      })),
    );
    // Hide the dock while the on-screen keyboard is open so it does not eat
    // the visible viewport. `visualViewport.height` shrinks when the
    // keyboard deploys (iOS & Android); the 150px threshold avoids toggling
    // on browser-chrome address-bar collapses.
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
    return { t, loggedIn, accountOpen, accountSheetRequested, dockItems, keyboardOpen };
  });
}
