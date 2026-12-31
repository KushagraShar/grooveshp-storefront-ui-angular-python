import { booleanAttribute, Component, computed, ElementRef, input, signal, viewChild } from '@angular/core';
import { useApp } from '@core/app-context';
import { Hydrated } from '@core/hydrated';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { hasChanged } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { UiSuspense } from '@core/suspense';
import { UiButton } from '@ui/button/button';
import { UiColorModeButton } from '@ui/color-mode-button/color-mode-button';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiNavigationMenu } from '@ui/navigation-menu/navigation-menu';
import type { NavigationMenuItem } from '@ui/navigation-menu/navigation-menu';
import type { NavLink } from '@shared/types/navigation';
import { Anchor } from '@app/components/anchor';
import { CartButton } from '@app/components/cart/cart-button';
import { LanguageSwitcher } from '@app/components/language/switcher';
import { SearchInput } from '@app/components/search/input';
import { TenantLogo } from '@app/components/tenant/logo';
import { UserNotificationsBell } from '@app/components/user/notifications-bell';
import { useBlogCategoryMenu } from '@app/composables/use-blog-category-menu';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useCategoryMenu } from '@app/composables/use-category-menu';
import { useGatedRoute } from '@app/composables/use-gated-route';
import { useLocaleKeyUntilHydrated } from '@app/composables/use-locale-key-until-hydrated';
import { useMenuPanels } from '@app/composables/use-menu-panels';
import { useNavigation } from '@app/composables/use-navigation';
import { usePhoneMenuOpen } from '@app/composables/use-phone-menu';
import { useStandardHeader } from '@app/composables/use-standard-header';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { isUnderLink, menuDropdownFor, withCurrentPage, withDropdownToggles } from '@app/utils/menu-dropdown';
import type { MenuDropdown } from '@app/utils/menu-dropdown';
import { pathLocation } from '@app/utils/route';
import { ChromeAccountMenu } from './account-menu';
import { ChromeAnnouncementBar } from './announcement-bar';
import { ChromeMegaMenu } from './mega-menu';
import { ChromeMobileMenu } from './mobile-menu';
import { MESSAGES } from './navbar.i18n';

const SHOP = 'shop';

const BLOG = 'blog';

/**
 * The storefront header.
 *
 * It draws its own `<header>`: a ready-made one that brings its mobile menu
 * stack along (a modal, a slideover and a drawer) would put the drawer's
 * script in every route's first load, and this is a component on every page. The
 * `data-slot` names and `--ui-header-height` are the library's, which
 * `ui-main` and the toaster's offset read.
 *
 * Desk: logo, the navigation (Shop opens the catalogue panel, Blog its
 * topics), then search, language, colour mode, favourites,
 * notifications, cart and the account control. Phone: the menu button, the logo, search and
 * cart — the rest lives in the menu and the tab bar.
 *
 * The navigation shows from `xl`, not `lg`: the row has to fit the
 * logo, the five links and the icon cluster in the store's LONGEST
 * language, and Greek's links are 525px against the board's English
 * 385px. From `lg` to `xl` the menu button stands in for them; at
 * 1024px the row would push the page past the viewport and squeeze the
 * logo to nothing.
 *
 * What a store may leave out or choose is its header's settings (`header_menu`):
 * the favourites (its account has them), the language and the colour mode (the
 * phone's menu always has both, and the footer), and whether the bar follows the
 * page. The logo, the menu, the search, the cart and the account are none: each
 * is the way to a page the store has.
 *
 * Everything per-visitor (cart count, favourites, the account menu,
 * notifications) is drawn in the browser alone: this header is part of the cached
 * anonymous render on `/`, `/products/**` and `/blog/**`.
 */
@Component({
  selector: 'app-chrome-navbar',
  imports: [
    Anchor,
    CartButton,
    ChromeAccountMenu,
    ChromeAnnouncementBar,
    ChromeMegaMenu,
    ChromeMobileMenu,
    Hydrated,
    LanguageSwitcher,
    SearchInput,
    TenantLogo,
    UiAttrs,
    UiButton,
    UiColorModeButton,
    UiContainer,
    UiNavigationMenu,
    UiSlot,
    UiSuspense,
    UserNotificationsBell,
  ],
  host: { 'data-host': '' },
  templateUrl: './navbar.html',
})
export class ChromeNavbar {
  readonly hideFavourites = input(false, { transform: booleanAttribute });
  readonly hideLanguages = input(false, { transform: booleanAttribute });
  readonly hideColorMode = input(false, { transform: booleanAttribute });
  readonly scrollsAway = input(false, { transform: booleanAttribute });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;

  protected readonly mounted = useMounted();

  protected readonly i18n = useStoreI18n('components/Chrome/Navbar', MESSAGES);
  protected readonly localeKeyUntilHydrated = useLocaleKeyUntilHydrated();
  private readonly route = useRoute();
  protected readonly localePath = useLocalePath();
  private readonly nuxtApp = useApp();
  protected readonly userSession = useUserSession();
  protected readonly tenantStore = useTenantStore();
  private readonly navigation = useNavigation();
  private readonly standardLinks = useStandardHeader();
  protected readonly mark = useBuilderMark();
  protected readonly categoryMenu = useCategoryMenu();
  private readonly blogCategoryMenu = useBlogCategoryMenu();

  // Not a store feature yet (`shared/utils/store-preference.ts`).
  protected readonly cartEnabled = useStoreFeature('cart');

  // Every link here is shown while the page it opens is serving, as the
  // one table of gated routes says (`shared/utils/gated-routes.ts`).
  protected readonly savedServing = useGatedRoute('/account/favourites/products');

  protected readonly offersServing = useGatedRoute('/offers');
  protected readonly searchServing = useGatedRoute('/search');

  // Sign-in and the account menu: a store without customer accounts has neither.
  protected readonly accountServing = useGatedRoute('/account');

  private readonly routeName = computed(() => this.nuxtApp.$routeBaseName(this.route));

  /** Active for the route itself and anything nested under it. */
  private readonly isRouteActive = (base: string) => {
    const name = this.routeName();
    if (typeof name !== 'string') return false;
    return name === base || name.startsWith(`${base}-`);
  };

  /**
   * The Shop entry. With categories it opens the catalogue panel (its
   * `#shop-content` slot); without them — or with the catalogue switched
   * off, where the composable fetches nothing — it is a plain link to the
   * listing.
   */
  private readonly shopItem = computed<NavigationMenuItem>(() => ({
    label: this.i18n.t('shop'),
    value: SHOP,
    slot: SHOP,
    to: this.localePath('products'),
    active: this.isRouteActive('products'),
    children: this.categoryMenu.hasCategories()
      ? this.categoryMenu
          .categories()
          .map((category) => ({ label: category.label, to: this.localePath(pathLocation(category.to)) }))
      : undefined,
  }));

  /**
   * The Blog entry. With topics it opens a panel of them, "all articles"
   * first and each topic with its post count, drawn by the menu itself
   * from the children; without them it is a plain link to the blog.
   */
  private readonly blogItem = computed<NavigationMenuItem>(() => ({
    label: this.i18n.t('blog'),
    value: BLOG,
    to: this.localePath('blog'),
    active: this.isRouteActive('blog'),
    children: this.blogCategoryMenu.hasBlogCategories()
      ? [
          { label: this.i18n.t('all_articles'), to: this.localePath('blog') },
          ...this.blogCategoryMenu.blogCategories().map((topic) => ({
            label: topic.label,
            description: this.i18n.t('articles', topic.postCount),
            to: this.localePath(pathLocation(topic.to)),
          })),
        ]
      : undefined,
    // The panel spans the header like the catalogue's, so its list keeps
    // to the page's container.
    ui: {
      childList: `
      mx-auto max-w-(--ui-container) grid-cols-4 gap-2 px-4 py-6
      sm:px-6
      lg:px-8
    `,
    },
  }));

  /** The entries a link opens a dropdown from (`menuDropdownFor`). */
  private readonly dropdownItems = computed<Record<MenuDropdown, NavigationMenuItem>>(() => ({
    shop: this.shopItem(),
    blog: this.blogItem(),
  }));

  /**
   * An operator's menu rows as navigation items; the listing and the
   * blog stay the Shop and Blog entries, under the operator's label.
   */
  private readonly fromLinks = (configured: NavLink[]): NavigationMenuItem[] =>
    configured.map((item) => {
      const dropdown = menuDropdownFor(item.to);
      if (dropdown)
        return { ...this.dropdownItems()[dropdown], ...this.mark(item), label: item.label, icon: item.icon };
      return {
        ...this.mark(item),
        label: item.label,
        icon: item.icon,
        to: item.to ? this.localePath(pathLocation(item.to)) : undefined,
        href: item.to ? undefined : item.href,
        target: item.href ? '_blank' : undefined,
        active: isUnderLink(item.to, this.route.path),
      };
    });

  private readonly items = computed<NavigationMenuItem[]>(() => {
    // An operator-configured header REPLACES the code menu — same
    // contract the mobile menu and the footer follow — except that its
    // entries for the listing and the blog stay the Shop and Blog
    // entries, under the operator's labels: configuring the header must
    // not take away their dropdowns here, or the sections that replace
    // them in the phone menu.
    const configured = this.navigation.headerItems();
    if (configured) return this.fromLinks(configured);

    return this.standardLinks().map(({ label, route }) => {
      const dropdown = menuDropdownFor(route);
      const name = route.slice(1);
      return dropdown
        ? this.dropdownItems()[dropdown]
        : { label: this.i18n.t(label), to: this.localePath(pathLocation(route)), active: this.isRouteActive(name) };
    });
  });

  /** The open dropdown's value — the catalogue panel dims the page below it. */
  protected readonly openItem = signal<string | undefined>(undefined);

  /**
   * The bar's entries: the current section marked, and each section with a
   * panel as its link plus a button that opens the panel.
   *
   * The button is at least 24px square (`min-w-6`; the bar makes it 40px
   * tall), its arrow centred where it always sat: the item's -8px margin
   * leaves it 16px of the row, as before. Where the pointer is coarse (a
   * touch tablet) it is 44px tall and 28px wide, which is all the row has
   * for it: the names' boxes (12px padding) leave 16px between them and
   * 40px between their words, so the button reaches back over its own
   * name's padding (-12px) to the end of that name's word and stops where
   * the next name's box starts. 44px wide would push the bar 28px per
   * section, and at 1280, the narrowest width that shows it, that squeezed
   * the search and the icon buttons beside it to 22px. A mouse's bar is
   * unchanged.
   */
  protected readonly barItems = computed(() =>
    withDropdownToggles(withCurrentPage(this.items(), this.route.path), {
      label: (section) => this.i18n.t('open_section', { section }),
      class: `
    -ms-2 min-h-6 min-w-6 justify-center px-1
    pointer-coarse:-my-0.5 pointer-coarse:-ms-3 pointer-coarse:min-h-11
    pointer-coarse:min-w-7
  `,
      open: this.openItem(),
    }),
  );

  /** Whether the bar has to be drawn anew, live or not. */
  protected readonly menuChanged = hasChanged(this.barItems);

  /** What the phone menu lists: the store's Mobile menu, else its Header menu, else the standard links above. */
  protected readonly mobileMenuItems = computed(() =>
    this.navigation.mobileLinks() ? this.fromLinks(this.navigation.mobileLinks()!) : this.items(),
  );

  protected readonly catalogueOpen = computed(() => this.openItem() === SHOP);

  // The mouse on a section's name or button, and a tap, click or key on the
  // button, open and close its panel (`useMenuPanels`).
  protected readonly menuPanels = useMenuPanels(this.openItem);

  private readonly menuButton = viewChild('menuButtonRef', { read: ElementRef<HTMLElement> });
  protected readonly mobileMenuOpen = usePhoneMenuOpen(this.menuButton, this.navigation.mobileLinks);
  protected readonly appTitle = computed(() => this.tenantStore.storeName() || '');
}
