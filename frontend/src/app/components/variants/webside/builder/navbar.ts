import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, contentChildren, input, signal } from '@angular/core';
import { useEventListener } from '@core/browser';
import { Hydrated } from '@core/hydrated';
import { useLocalePath } from '@core/i18n';
import { onMounted, useMounted } from '@core/lifecycle';
import { useRuntimeConfig } from '@core/runtime-config';
import { useUserSession } from '@core/session';
import { UiSuspense } from '@core/suspense';
import { UiButton } from '@ui/button/button';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { Anchor } from '@app/components/anchor';
import { MobileOrTabletOnly } from '@app/components/mobile-or-tablet-only';
import { TenantLogo } from '@app/components/tenant/logo';
import { WebsideCartButton } from '@app/components/variants/webside/cart/cart-button';
import { WebsideLanguageSwitcher } from '@app/components/variants/webside/language/switcher';
import { WebsidePageBurgerMenu } from '@app/components/variants/webside/page/burger-menu';
import { WebsideSearchInput } from '@app/components/variants/webside/search/input';
import { WebsideUserNotificationsBell } from '@app/components/variants/webside/user/notifications-bell';
import { useDevice } from '@app/composables/use-device';
import { useGatedRoute } from '@app/composables/use-gated-route';
import { useLocaleKeyUntilHydrated } from '@app/composables/use-locale-key-until-hydrated';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTabBarCart } from '@app/composables/use-tab-bar-cart';
import { useTenantStore } from '@app/stores/tenant';
import { MESSAGES } from './navbar.i18n';

@Component({
  selector: 'app-webside-builder-navbar',
  imports: [
    Anchor,
    Hydrated,
    MobileOrTabletOnly,
    NgTemplateOutlet,
    TenantLogo,
    UiButton,
    UiSlot,
    UiSuspense,
    WebsideCartButton,
    WebsideLanguageSwitcher,
    WebsidePageBurgerMenu,
    WebsideSearchInput,
    WebsideUserNotificationsBell,
  ],
  host: { 'data-host': '' },
  templateUrl: './navbar.html',
})
export class WebsideBuilderNavbar {
  readonly useToggle = input(false, { transform: booleanAttribute });

  /** The store leaves the favourites out of its header. */
  readonly hideFavourites = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly cx = cx;

  protected readonly mounted = useMounted();
  private readonly config = useRuntimeConfig();
  protected readonly userSession = useUserSession();
  protected readonly device = useDevice();
  protected readonly isScrolled = signal(false);
  protected readonly tenantStore = useTenantStore();
  protected readonly appTitle = computed(() => this.tenantStore.storeName() || (this.config.public.appTitle as string));

  // Cart chrome for shop-dark tenants — mirrors Page/Navbar's gate.
  protected readonly cartEnabled = useStoreFeature('cart');

  // Search lists the catalogue: no catalogue, no search page to search on.
  protected readonly searchServing = useGatedRoute('/search');

  // The phone's row as the board draws it: search and favourites. The cart is
  // the tab bar's when the tab bar carries it (not on account pages, nor
  // without a tab bar), the theme the burger menu's.
  protected readonly tabBarCart = useTabBarCart();

  protected readonly savedPostsServing = useGatedRoute('/account/favourites/posts');
  protected readonly localePath = useLocalePath();
  protected readonly i18n = useStoreI18n('components/variants/webside/Builder/Navbar', MESSAGES);
  protected readonly localeKeyUntilHydrated = useLocaleKeyUntilHydrated();

  private readonly handleScroll = () => {
    this.isScrolled.set(window.scrollY > 0);
  };

  constructor() {
    useEventListener('scroll', this.handleScroll, { passive: true });
    onMounted(() => {
      this.handleScroll();
    });
  }
}
