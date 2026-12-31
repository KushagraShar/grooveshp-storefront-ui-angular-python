import { Component, computed, ElementRef, viewChild } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { useMounted } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { useRuntimeConfig } from '@core/runtime-config';
import { useUserSession } from '@core/session';
import { UiAccordion } from '@ui/accordion/accordion';
import { UiButton } from '@ui/button/button';
import { UiColorModeSelect } from '@ui/color-mode-select/color-mode-select';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';
import { UiLink } from '@ui/link/link';
import { LinkTo } from '@ui/link/link-to';
import { UiNavigationMenu } from '@ui/navigation-menu/navigation-menu';
import type { NavigationMenuItem } from '@ui/navigation-menu/navigation-menu';
import { UiSlideover } from '@ui/slideover/slideover';
import { TenantLogo } from '@app/components/tenant/logo';
import { UserAvatar } from '@app/components/user/avatar';
import { useAccountMenus } from '@app/composables/use-account-menus';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useBlogCategoryMenu } from '@app/composables/use-blog-category-menu';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useCategoryMenu } from '@app/composables/use-category-menu';
import { useCookieControl } from '@app/composables/use-cookie-control';
import { useGatedRoute } from '@app/composables/use-gated-route';
import { useNavigation } from '@app/composables/use-navigation';
import { useOverlayPremount } from '@app/composables/use-overlay-premount';
import { usePhoneMenuOpen, usePhoneMenuPanel } from '@app/composables/use-phone-menu';
import { useSignOut } from '@app/composables/use-sign-out';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { useUserStore } from '@app/stores/user';
import { menuDropdownFor } from '@app/utils/menu-dropdown';
import type { MenuDropdown } from '@app/utils/menu-dropdown';
import { pathLocation } from '@app/utils/route';
import { MESSAGES } from './burger-menu.i18n';
import { WebsidePageMenuPicture } from './menu-picture';

@Component({
  selector: 'app-webside-page-burger-menu',
  imports: [
    LinkTo,
    TenantLogo,
    UiAccordion,
    UiButton,
    UiColorModeSelect,
    UiDynamic,
    UiIcon,
    UiLink,
    UiNavigationMenu,
    UiSlot,
    UserAvatar,
    WebsidePageMenuPicture,
  ],
  host: { 'data-host': '' },
  templateUrl: './burger-menu.html',
})
export class WebsidePageBurgerMenu {
  protected readonly UiSlideover = UiSlideover;
  protected readonly pathLocation = pathLocation;

  protected readonly mounted = useMounted();

  /**
   * Webside's phone menu, in sections: the shopper's account, the shop
   * (all products, then each category with its picture and count), the
   * blog (all articles, then its topics), the store's own links, and the
   * appearance (light, dark or the device's). A section for a feature the
   * store has switched off is not drawn. Every control is at least 44px
   * tall.
   *
   * Its content is mounted, hidden, once the page is idle, so a tap only
   * shows it; any navigation closes it.
   */
  private readonly config = useRuntimeConfig();

  protected readonly i18n = useStoreI18n('components/variants/webside/Page/BurgerMenu', MESSAGES);
  protected readonly localePath = useLocalePath();
  private readonly route = useRoute();
  protected readonly userSession = useUserSession();
  protected readonly userStore = useUserStore();
  protected readonly accountMenus = useAccountMenus();
  private readonly signOut = useSignOut();
  private readonly cookieControl = useCookieControl();
  protected readonly tenantStore = useTenantStore();
  protected readonly appTitle = computed(() => this.tenantStore.storeName() || (this.config.public.appTitle as string));

  // Gift-card purchase page discoverability, matching the desktop navbar.
  private readonly giftCardsServing = useGatedRoute('/gift-cards');

  // Every section and link is shown while the page it opens is serving, as
  // the one table of gated routes says (`shared/utils/gated-routes.ts`).
  protected readonly shopServing = useGatedRoute('/products');

  protected readonly blogServing = useGatedRoute('/blog');
  private readonly searchServing = useGatedRoute('/search');
  private readonly authLinks = useAuthLinks();

  // No customer accounts, no sign-in and sign-up card.
  protected readonly accountServing = useGatedRoute('/account');

  protected readonly categoryMenu = useCategoryMenu();
  protected readonly blogCategoryMenu = useBlogCategoryMenu();
  private readonly navigation = useNavigation();
  protected readonly mark = useBuilderMark();
  private readonly menuButton = viewChild('menuButtonRef', { read: ElementRef<HTMLElement> });
  protected readonly open = usePhoneMenuOpen(this.menuButton, this.navigation.mobileLinks);
  protected readonly phoneMenuPanel = usePhoneMenuPanel(this.open);

  // Mounted ahead of the first tap, so opening it only shows it (INP).
  protected readonly premount = useOverlayPremount();

  protected readonly greetingName = computed(() => {
    if (!this.userSession.loggedIn()) return '';
    return this.userStore.account()?.firstName?.trim() || this.userSession.user()?.email?.split('@')[0] || '';
  });

  /** The sections that cover a link's target, so the store's links do not repeat them. */
  private readonly sectionShown = computed<Record<MenuDropdown, boolean>>(() => ({
    shop: this.shopServing(),
    blog: this.blogServing(),
  }));

  /** Whether a link to `path` is already a section of the menu. */
  private readonly coveredBySection = (path: string | undefined) => {
    const dropdown = menuDropdownFor(path);
    return dropdown !== undefined && this.sectionShown()[dropdown];
  };

  /**
   * The store's own links: its Mobile menu, or the built-in ones for a store
   * that made none, whatever its header holds (`phoneMenuFollowsHeader`).
   * Either way without the links the shop and blog sections already stand for.
   */
  protected readonly storeLinks = computed<NavigationMenuItem[]>(() => {
    const configured = this.navigation.mobileLinks();
    if (configured) {
      return configured
        .filter((item) => !this.coveredBySection(item.to))
        .map((item) => ({
          ...this.mark(item),
          label: item.label,
          icon: item.icon ?? 'i-heroicons-link',
          to: item.to ? this.localePath(pathLocation(item.to)) : undefined,
          href: item.to ? undefined : item.href,
          target: item.href ? '_blank' : undefined,
        }));
    }
    const base: NavigationMenuItem[] = [
      {
        label: this.i18n.t('home'),
        icon: 'i-heroicons-home',
        to: this.localePath('index'),
      },
    ];
    if (this.giftCardsServing()) {
      base.push({
        label: this.i18n.t('gift_cards'),
        icon: 'i-heroicons-gift',
        to: this.localePath('gift-cards'),
      });
    }
    if (this.searchServing()) {
      base.push({
        label: this.i18n.t('search.title'),
        icon: 'i-heroicons-magnifying-glass',
        to: this.localePath('search'),
      });
    }
    return base;
  });

  protected readonly accountAccordionItems = computed(() => [
    {
      label: this.i18n.t('account'),
      icon: 'i-heroicons-user',
      slot: 'account-menu' as const,
    },
  ]);

  protected readonly onClickLogout = async () => {
    this.open.set(false);
    await this.signOut.signOut();
  };

  protected readonly loginTo = computed(() => this.localePath(this.authLinks.signIn()));
  protected readonly signupTo = computed(() => this.localePath(this.authLinks.signUp()));

  protected readonly onClickCookieSettings = () => {
    this.open.set(false);
    this.cookieControl.isModalActive.set(true);
  };

  constructor() {
    watch(
      () => this.route.fullPath,
      () => {
        this.open.set(false);
      },
    );
  }
}
