import { Component, computed, input, model, signal } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import { watch } from '@core/reactivity';
import { navigateTo } from '@core/routing/navigation';
import { useRoute } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { UiButton } from '@ui/button/button';
import { UiColorModeSelect } from '@ui/color-mode-select/color-mode-select';
import { UiDynamic } from '@ui/core/dynamic';
import { UiSlot } from '@ui/core/slot';
import { UiNavigationMenu } from '@ui/navigation-menu/navigation-menu';
import type { NavigationMenuItem } from '@ui/navigation-menu/navigation-menu';
import { UiSeparator } from '@ui/separator/separator';
import { UiSlideover } from '@ui/slideover/slideover';
import { UiTree } from '@ui/tree/tree';
import type { TreeItem } from '@ui/tree/tree-item';
import { LanguageSwitcher } from '@app/components/language/switcher';
import { TenantLogo } from '@app/components/tenant/logo';
import { useAuthLinks } from '@app/composables/use-auth-links';
import { useBlogCategoryMenu } from '@app/composables/use-blog-category-menu';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useCategoryMenu } from '@app/composables/use-category-menu';
import { useGatedRoute } from '@app/composables/use-gated-route';
import { useOverlayPremount } from '@app/composables/use-overlay-premount';
import { usePhoneMenuPanel } from '@app/composables/use-phone-menu';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantStore } from '@app/stores/tenant';
import { pathLocation } from '@app/utils/route';
import { ChromeMobileMenuAccount } from './mobile-menu-account';
import { MESSAGES } from './mobile-menu.i18n';

/**
 * The phone menu: the shopper's account, the catalogue as a tree, the
 * blog's topics, the rest of the header's navigation, and the controls
 * that do not fit the bar.
 *
 * Loaded lazily and drawn in the browser alone by the header, so the
 * slideover's script stays out of every page's eager graph — the reason
 * the header draws its own element in the first place. The panel's content is premounted once
 * the page is idle (`useOverlayPremount`), so a tap only shows it; the
 * account card still waits for the panel's first opening, so its loyalty
 * request is made when the menu is, not on every page.
 */
@Component({
  selector: 'app-chrome-mobile-menu',
  imports: [
    ChromeMobileMenuAccount,
    LanguageSwitcher,
    TenantLogo,
    UiButton,
    UiColorModeSelect,
    UiDynamic,
    UiNavigationMenu,
    UiSeparator,
    UiSlot,
    UiTree,
  ],
  host: { 'data-host': '' },
  templateUrl: './mobile-menu.html',
})
export class ChromeMobileMenu {
  readonly items = input.required<NavigationMenuItem[]>();

  readonly open = model<boolean>(false);

  protected readonly UiSlideover = UiSlideover;

  protected readonly i18n = useStoreI18n('components/Chrome/MobileMenu', MESSAGES);
  private readonly route = useRoute();
  protected readonly localePath = useLocalePath();
  protected readonly mark = useBuilderMark();
  protected readonly phoneMenuPanel = usePhoneMenuPanel(this.open);
  protected readonly tenantStore = useTenantStore();
  protected readonly userSession = useUserSession();
  protected readonly authLinks = useAuthLinks();

  // No customer accounts, no sign-in.
  protected readonly accountServing = useGatedRoute('/account');

  protected readonly categoryMenu = useCategoryMenu();
  protected readonly blogCategoryMenu = useBlogCategoryMenu();
  protected readonly premount = useOverlayPremount();

  // Turns true on the first opening and stays true, so the card does not
  // vanish under the panel's closing animation.
  protected readonly opened = signal(false);

  /**
   * The catalogue as a `ui-tree`. A branch opens on "All in" its category,
   * then its children; a leaf goes to its category. Each leaf carries its
   * own `onSelect` because a tree's selection is the item object, and a
   * branch carries none so that picking it only opens it.
   */
  protected readonly categoryTree = computed<TreeItem[]>(() =>
    this.categoryMenu.categories().map((category) => {
      if (!category.children.length) {
        return { label: category.label, value: category.to, onSelect: () => this.go(category.to) };
      }
      const child = (label: string, to: string): TreeItem => ({
        label,
        value: to,
        class: 'h-11 font-medium',
        onSelect: () => this.go(to),
      });
      return {
        label: category.label,
        value: category.to,
        children: [
          child(this.i18n.t('all_in', { category: category.label }), category.to),
          ...category.children.map((entry) => child(entry.label, entry.to)),
        ],
      };
    }),
  );

  /** The blog's topics, "all articles" first; links, so a tap navigates and the panel closes. */
  protected readonly blogLinks = computed<NavigationMenuItem[]>(() => [
    { label: this.i18n.t('all_articles'), to: this.localePath('blog') },
    ...this.blogCategoryMenu.blogCategories().map((topic) => ({
      label: topic.label,
      to: this.localePath(pathLocation(topic.to)),
      badge: { label: String(topic.postCount), color: 'neutral' as const, variant: 'subtle' as const },
    })),
  ]);

  /** The header's entries after the catalogue and the blog, which their sections replace. */
  protected readonly links = computed(() => this.items().filter((item) => !item.children));

  constructor() {
    watch(
      this.open,
      (value) => {
        if (value) this.opened.set(true);
      },
      { immediate: true },
    );
    // Any navigation closes the panel, including one started from a link
    // inside it that this component does not handle itself.
    watch(
      () => this.route.fullPath,
      () => {
        this.open.set(false);
      },
    );
  }

  private async go(path: string) {
    this.open.set(false);
    await navigateTo(this.localePath(pathLocation(path)));
  }
}
