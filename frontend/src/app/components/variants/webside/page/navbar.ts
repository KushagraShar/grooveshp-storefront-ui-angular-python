import { booleanAttribute, Component, computed, input, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { Hydrated } from '@core/hydrated';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { hasChanged } from '@core/reactivity';
import { navigateTo } from '@core/routing/navigation';
import { useRoute } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { UiSuspense } from '@core/suspense';
import { UiButton } from '@ui/button/button';
import { UiColorModeButton } from '@ui/color-mode-button/color-mode-button';
import { UiAttrs } from '@ui/core/attrs';
import { UiSlot } from '@ui/core/slot';
import { UiDropdownMenu } from '@ui/dropdown-menu/dropdown-menu';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { UiNavigationMenu } from '@ui/navigation-menu/navigation-menu';
import type { NavigationMenuItem } from '@ui/navigation-menu/navigation-menu';
import { Anchor } from '@app/components/anchor';
import { UserAvatar } from '@app/components/user/avatar';
import { WebsideBuilderNavbar } from '@app/components/variants/webside/builder/navbar';
import { WebsideCartButton } from '@app/components/variants/webside/cart/cart-button';
import { WebsideLanguageSwitcher } from '@app/components/variants/webside/language/switcher';
import { WebsideSearchInput } from '@app/components/variants/webside/search/input';
import { WebsideUserNotificationsBell } from '@app/components/variants/webside/user/notifications-bell';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useBlogCategoryMenu } from '@app/composables/use-blog-category-menu';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useCategoryMenu } from '@app/composables/use-category-menu';
import { useDevice } from '@app/composables/use-device';
import { useGatedRoute } from '@app/composables/use-gated-route';
import { useLocaleKeyUntilHydrated } from '@app/composables/use-locale-key-until-hydrated';
import { useMenuPanels } from '@app/composables/use-menu-panels';
import { useNavigation } from '@app/composables/use-navigation';
import { useSignOut } from '@app/composables/use-sign-out';
import { useStandardHeader } from '@app/composables/use-standard-header';
import { useStoreFeature } from '@app/composables/use-store-feature';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { isUnderLink, menuDropdownFor, withCurrentPage, withDropdownToggles } from '@app/utils/menu-dropdown';
import type { MenuDropdown } from '@app/utils/menu-dropdown';
import { pathLocation } from '@app/utils/route';
import { WebsidePageMenuPicture } from './menu-picture';
import { MESSAGES } from './navbar.i18n';

interface MenuTile {
  id: number;
  label: string;
  /** Its page, before the locale prefix. */
  to: string;
  /** A blog topic's icon, drawn instead of the picture. */
  icon?: string;
  imagePath: string;
  count: string;
}

/** What a dropdown shows: its tiles, then a link to everything. */
interface MenuPanel {
  dropdown: MenuDropdown;
  title: string;
  tiles: MenuTile[];
  allLabel: string;
  allTo: string;
}

@Component({
  selector: 'app-webside-page-navbar',
  imports: [
    Anchor,
    Hydrated,
    UiAttrs,
    UiButton,
    UiColorModeButton,
    UiDropdownMenu,
    UiIcon,
    UiLink,
    UiNavigationMenu,
    UiSlot,
    UiSuspense,
    UserAvatar,
    WebsideBuilderNavbar,
    WebsideCartButton,
    WebsideLanguageSwitcher,
    WebsidePageMenuPicture,
    WebsideSearchInput,
    WebsideUserNotificationsBell,
  ],
  host: { 'data-host': '' },
  templateUrl: './navbar.html',
})
export class WebsidePageNavbar {
  readonly hideFavourites = input(false, { transform: booleanAttribute });

  protected readonly pathLocation = pathLocation;

  protected readonly mounted = useMounted();

  protected readonly userSession = useUserSession();
  private readonly signOut = useSignOut();
  private readonly route = useRoute();
  protected readonly i18n = useStoreI18n('components/variants/webside/Page/Navbar', MESSAGES);
  protected readonly localeKeyUntilHydrated = useLocaleKeyUntilHydrated();
  protected readonly tenantStore = useTenantStore();
  protected readonly localePath = useLocalePath();
  private readonly nuxtApp = useApp();
  protected readonly device = useDevice();

  // Cart chrome for shop-dark tenants (content site now, eshop later).
  protected readonly cartEnabled = useStoreFeature('cart');

  // Every link here is shown while the page it opens is serving, as the
  // one table of gated routes says (`shared/utils/gated-routes.ts`).
  protected readonly searchServing = useGatedRoute('/search');

  protected readonly savedPostsServing = useGatedRoute('/account/favourites/posts');
  protected readonly authLinks = useAuthLinks();

  // No customer accounts, no sign-in icon.
  protected readonly accountServing = useGatedRoute('/account');

  private readonly routeName = computed(() => this.nuxtApp.$routeBaseName(this.route));

  // Used for the main-nav active-route state. Matches the anchor's
  // base route name plus any nested page under it (products-id-slug,
  // products-category-id-slug, blog-post-id-slug…) so the user stays
  // oriented while drilling into category or detail pages.
  private readonly isRouteActive = (base: string) => {
    const name = this.routeName();
    if (!name) return false;
    if (name === base) return true;
    return typeof name === 'string' && name.startsWith(`${base}-`);
  };

  private readonly navigation = useNavigation();
  private readonly standardLinks = useStandardHeader('webside');
  protected readonly mark = useBuilderMark();
  private readonly categoryMenu = useCategoryMenu();
  private readonly blogCategoryMenu = useBlogCategoryMenu();

  /**
   * The dropdowns that have something to show. The shop's opens the
   * store's product categories, the blog's its topics; a list that is
   * empty, switched off or failed to load leaves its entry a plain link,
   * never an empty panel.
   */
  protected readonly panels = computed<MenuPanel[]>(() => {
    const out: MenuPanel[] = [];
    if (this.categoryMenu.hasCategories()) {
      out.push({
        dropdown: 'shop',
        title: this.i18n.t('categories'),
        tiles: this.categoryMenu.categories().map((category) => ({
          id: category.id,
          label: category.label,
          to: category.to,
          imagePath: category.imagePath,
          count: this.i18n.t('products_count', category.productCount),
        })),
        allLabel: this.i18n.t('all_products'),
        allTo: this.localePath('products'),
      });
    }
    if (this.blogCategoryMenu.hasBlogCategories()) {
      out.push({
        dropdown: 'blog',
        title: this.i18n.t('topics'),
        tiles: this.blogCategoryMenu.blogCategories().map((topic) => ({
          id: topic.id,
          label: topic.label,
          to: topic.to,
          icon: topic.icon,
          imagePath: topic.imagePath,
          count: this.i18n.t('articles_count', topic.postCount),
        })),
        allLabel: this.i18n.t('all_articles'),
        allTo: this.localePath('blog'),
      });
    }
    return out;
  });

  /**
   * The panel a link to `path` opens: the slot it is drawn in and the
   * entries it lists. A section with none is a plain link
   * (`withDropdownToggles`).
   */
  private readonly panelOf = (path: string | undefined): Pick<NavigationMenuItem, 'slot' | 'children'> => {
    const dropdown = menuDropdownFor(path);
    const panel = this.panels().find((candidate) => candidate.dropdown === dropdown);
    return panel
      ? {
          slot: panel.dropdown,
          children: panel.tiles.map((tile) => ({ label: tile.label, to: this.localePath(pathLocation(tile.to)) })),
        }
      : {};
  };

  private readonly navItems = computed<NavigationMenuItem[]>(() => {
    // Operator-configured header menu wins; without one the standard links
    // (`useStandardHeader`). Either way the link to the listing and the link to
    // the blog open their dropdowns.
    const configured = this.navigation.headerItems();
    if (configured) {
      return configured.map((item) => ({
        ...this.mark(item),
        label: item.label,
        icon: item.icon,
        to: item.to ? this.localePath(pathLocation(item.to)) : undefined,
        href: item.to ? undefined : item.href,
        target: item.href ? '_blank' : undefined,
        active: isUnderLink(item.to, this.route.path),
        value: item.to ?? item.href,
        ...this.panelOf(item.to),
      }));
    }
    return this.standardLinks().map(({ label, route }) => {
      const name = route.slice(1);
      return {
        label: this.i18n.t(label),
        to: this.localePath(pathLocation(route)),
        active: this.isRouteActive(name),
        // The names the menu tells its open section by.
        ...(menuDropdownFor(route) && { value: name, ...this.panelOf(route) }),
      };
    });
  });

  /** The section whose panel is open: the mouse on its name or button, or a tap, click or key on the button (`useMenuPanels`). */
  protected readonly openSection = signal<string | undefined>(undefined);

  protected readonly menuPanels = useMenuPanels(this.openSection);

  /**
   * The bar's entries: the current section marked, and each section with a
   * panel as its link plus a button that opens the panel.
   *
   * The button is at least 24px square (`min-w-6`; the bar makes it 28px
   * tall), its arrow centred where it always sat: the item's -12px margin
   * leaves it 12px of the row, as before. Where the pointer is coarse (a
   * touch tablet) it is a 44px target in the same place: the names have no
   * padding and the row's gap is 16px, so a name's end and the next name's
   * start are 16 + 12 + 16 = 44px apart, and the button spans exactly that
   * (-16px each side, -8px above and below), touching neither name and
   * moving nothing in the row.
   */
  protected readonly barItems = computed(() =>
    withDropdownToggles(withCurrentPage(this.navItems(), this.route.path), {
      label: (section) => this.i18n.t('open_section', { section }),
      class: `
    -ms-3 min-h-6 min-w-6 justify-center px-1
    pointer-coarse:-mx-4 pointer-coarse:-my-2 pointer-coarse:min-h-11
    pointer-coarse:min-w-11
  `,
      open: this.openSection(),
    }),
  );

  /** Whether the bar has to be drawn anew, live or not. */
  protected readonly menuChanged = hasChanged(this.barItems);

  protected readonly items = computed(() => [
    [
      {
        label: this.userSession.user()?.email ?? '',
        slot: 'account',
        disabled: true,
        icon: undefined,
      },
    ],
    [
      {
        label: this.i18n.t('account'),
        icon: 'i-heroicons-user',
        onSelect: async () => await navigateTo(this.localePath('account')),
      },
      {
        label: this.i18n.t('settings'),
        icon: 'i-heroicons-cog-8-tooth',
        onSelect: async () => await navigateTo(this.localePath('account-settings')),
      },
    ],
    [
      {
        label: this.i18n.t('logout'),
        icon: 'i-heroicons-arrow-left-on-rectangle',
        onSelect: () => this.signOut.signOut(),
      },
    ],
  ]);
}
