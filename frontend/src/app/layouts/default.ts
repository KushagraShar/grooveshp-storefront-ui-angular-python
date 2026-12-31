import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { useApp } from '@core/app-context';
import { ContextNode } from '@core/context';
import { useMounted } from '@core/lifecycle';
import { useRoute } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { defaultSlot } from '@ui/core/default-slot';
import { UiDynamic } from '@ui/core/dynamic';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import { UiMain } from '@ui/main/main';
import { resolveDesign } from '@shared/theme/design';
import { CartDrawerHost } from '@app/components/cart/drawer-host';
import { ChromeFundingBanner } from '@app/components/chrome/funding-banner';
import { ChromeSectionGroup } from '@app/components/chrome/section-group';
import { ChromeSkipLink } from '@app/components/chrome/skip-link';
import { useBuilderSurface } from '@app/composables/use-builder-canvas';
import { provideBuilderMark } from '@app/composables/use-builder-mark';
import { useStorePreference } from '@app/composables/use-store-preference';
import { useTabBarCart } from '@app/composables/use-tab-bar-cart';
import { useTenantStore } from '@app/stores/tenant';
import { isAccountRouteName, isAuthFlowRoute, isAuthPageRoute } from '@app/utils/route';
import { resolveChrome } from '@app/utils/variant-registry';

@Component({
  selector: 'app-default-layout',
  imports: [
    CartDrawerHost,
    ChromeFundingBanner,
    ChromeSectionGroup,
    ChromeSkipLink,
    NgTemplateOutlet,
    UiDynamic,
    UiMain,
  ],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './default.html',
})
export class DefaultLayout {
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly cx = cx;

  protected readonly mounted = useMounted();
  private readonly tenantStore = useTenantStore();

  // Per-tenant chrome. Resolved by schema, exactly as the page builder
  // resolves section variants; the platform's own for every tenant
  // without a variant (see utils/variant-registry.ts).
  protected readonly mobileNav = computed(() => resolveChrome('mobile_nav', this.tenantStore.schemaName()));

  // The shopping assistant, per tenant like the rest of the chrome.
  protected readonly assistant = computed(() => resolveChrome('assistant', this.tenantStore.schemaName()));

  // The signed-in account area's frame (banner + sidebar), per tenant
  // like the rest of the chrome.
  protected readonly accountShell = computed(() => resolveChrome('account_shell', this.tenantStore.schemaName()));

  // What a design draws around the sign-in, sign-up and re-authentication pages.
  protected readonly authFrame = computed(() => resolveChrome('auth_frame', this.tenantStore.schemaName()));

  private readonly nuxtApp = useApp();
  private readonly route = useRoute();
  private readonly userSession = useUserSession();

  // Merchant UI toggle — fails OPEN: core navigation must never vanish
  // because the settings endpoint hiccuped.
  protected readonly mobileBottomNavEnabled = useStorePreference('mobileBottomNav');

  private readonly routeName = computed(() => this.nuxtApp.$routeBaseName(this.route));

  // Account pages get the user-area chrome (account info banner + sidebar
  // on lg+). Single layout, route-aware.
  private readonly isAccountRoute = computed(() => isAccountRouteName(this.routeName()));

  // Whether the tab bar draws the Cart tab here: the one answer a design's
  // header reads too, so it draws its own cart button when the tab bar does not.
  protected readonly tabBarCart = useTabBarCart();

  // Auth-flow pages (login, signup, OAuth callback, password reset, MFA
  // challenge) live under /account/* but must NOT render the user chrome
  // even if the user is logged in — otherwise a stale loggedIn state
  // during a guest-redirect race would wrap the login form in the user's
  // account sidebar.
  private readonly onAuthFlowRoute = computed(() => {
    const name = this.routeName();
    return typeof name === 'string' && isAuthFlowRoute(name);
  });

  protected readonly onAuthPageRoute = computed(() => {
    const name = this.routeName();
    return typeof name === 'string' && isAuthPageRoute(name);
  });

  protected readonly showUserChrome = computed(
    () => this.isAccountRoute() && !this.onAuthFlowRoute() && this.userSession.loggedIn() && this.userSession.user(),
  );

  // The webside design's tab bar and sticky add-to-cart bar are strips
  // along the screen's bottom edge, so they would cover the end of the
  // footer (merchant identity + opening hours). The footer keeps clear of
  // whatever the dock holds there (`--dock-*` in src/styles/main.css):
  // the bottom inset, plus each bar's height while it is on screen. A designed storefront's footer keeps its own last line
  // clear of its floating dock, so it gets no strip of ground under it.
  protected readonly footerClass = computed(() =>
    resolveDesign(this.tenantStore.schemaName())
      ? ''
      : 'pb-[calc(var(--dock-inset)+var(--dock-tabbar)+var(--dock-bar))]',
  );

  constructor() {
    // On the editor's preview the chrome marks the nodes of the store's menus, so
    // a click picks them there (`useBuilderMark`): the links and columns in the
    // chrome's own components, the header and the footer where each is placed
    // (`Chrome/SectionGroup`). The phone's menu is open there while it, or an entry
    // of it, is picked (`usePhoneMenuOpen`).
    if (useBuilderSurface() === 'canvas') provideBuilderMark();
  }
}
