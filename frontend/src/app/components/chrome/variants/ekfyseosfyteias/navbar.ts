import { Component, computed, input, viewChild, ViewEncapsulation } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { onKeyStroke } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { watch } from '@core/reactivity';
import { useRoute } from '@core/routing/router';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { LinkTo } from '@ui/link/link-to';
import { splitLocale } from '@shared/i18n/locale-from-path';
import { TenantLogo } from '@app/components/tenant/logo';
import { useBuilderMark } from '@app/composables/use-builder-mark';
import { useMerchantIdentity } from '@app/composables/use-merchant-identity';
import { useNavigation } from '@app/composables/use-navigation';
import { usePhoneMenuOpen, usePhoneMenuPanel } from '@app/composables/use-phone-menu';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useTenantBranding } from '@app/composables/use-tenant-branding';
import { useTenantStore } from '@app/stores/tenant';
import { currentMark, isUnderLink } from '@app/utils/menu-dropdown';
import { ChromeVariantsEkfyseosfyteiasColorModeToggle } from './color-mode-toggle';
import { ChromeVariantsEkfyseosfyteiasLanguageSwitch } from './language-switch';
import { MESSAGES } from './navbar.i18n';

const MENU_ID = 'fy-mobile-menu';

@Component({
  selector: 'app-chrome-variants-ekfyseosfyteias-navbar',
  imports: [
    ChromeVariantsEkfyseosfyteiasColorModeToggle,
    ChromeVariantsEkfyseosfyteiasLanguageSwitch,
    LinkTo,
    TenantLogo,
    UiAttrs,
    UiIcon,
  ],
  host: { 'data-host': '' },
  // The colours of this design, for as long as one of its components is on the page.
  styleUrl: '../../../../../styles/tenants/ekfyseosfyteias.css',
  encapsulation: ViewEncapsulation.None,
  templateUrl: './navbar.html',
})
export class ChromeVariantsEkfyseosfyteiasNavbar {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly currentMark = currentMark;
  protected readonly splitLocale = splitLocale;

  protected readonly localePath = useLocalePath();

  protected readonly MENU_ID = MENU_ID;

  private readonly menuButtonRef = viewChild<ElementRef<HTMLButtonElement>>('menuButtonRef');
  private readonly menuButton = computed(() => this.menuButtonRef()?.nativeElement);
  protected readonly i18n = useStoreI18n('components/Chrome/variants/ekfyseosfyteias/Navbar', MESSAGES);
  protected readonly route = useRoute();
  protected readonly tenantStore = useTenantStore();
  private readonly navigation = useNavigation();
  protected readonly mark = useBuilderMark();
  private readonly merchantIdentity = useMerchantIdentity();
  protected readonly tenantBranding = useTenantBranding();
  protected readonly open = usePhoneMenuOpen(this.menuButton, this.navigation.mobileLinks);
  protected readonly phoneMenuPanel = usePhoneMenuPanel(this.open);
  protected readonly links = computed(() => this.navigation.headerItems() ?? []);
  protected readonly mobileNavLinks = computed(() => this.navigation.mobileLinks() ?? []);
  protected readonly phone = computed(() => this.merchantIdentity.identity()?.phone?.trim() ?? '');
  protected readonly telHref = computed(() => `tel:${this.phone().replace(/\s+/g, '')}`);
  protected readonly isActive = (path?: string) => isUnderLink(path, this.route.path);

  constructor() {
    watch(
      () => this.route.fullPath,
      () => {
        this.open.set(false);
      },
    );
    onKeyStroke('Escape', () => {
      if (!this.open()) return;
      this.open.set(false);
      this.menuButton()?.focus();
    });
  }
}
