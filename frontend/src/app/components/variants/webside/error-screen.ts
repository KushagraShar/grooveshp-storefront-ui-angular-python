import { booleanAttribute, Component, computed, input, isDevMode, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import type { AppError } from '@core/async-data';
import { countTo } from '@core/collections';
import { ContextNode } from '@core/context';
import { clearError } from '@core/error';
import { useHead, useSeoMeta } from '@core/head';
import { asyncSetup } from '@core/lifecycle';
import { isServer } from '@core/platform';
import { useRouter } from '@core/routing/router';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { UiCard } from '@ui/card/card';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { UiDynamic } from '@ui/core/dynamic';
import { UiPrimitive } from '@ui/core/primitive';
import { UiSlot } from '@ui/core/slot';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiIcon } from '@ui/icon/icon';
import { UiToaster } from '@ui/toaster/toaster';
import type { BuilderSection } from '@shared/types/builder';
import { StorefrontAnchoredPage } from '@app/components/storefront/anchored-page';
import { useBuilderSections } from '@app/composables/use-builder-sections';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useStoreSettings } from '@app/composables/use-store-settings';
import { useTenantBranding } from '@app/composables/use-tenant-branding';
import { APP_TOASTER } from '@app/utils/app-toaster';
import { MESSAGES } from './error-screen.i18n';

@Component({
  selector: 'app-webside-error-screen',
  imports: [StorefrontAnchoredPage, UiAlert, UiAttrs, UiButton, UiCard, UiDynamic, UiIcon, UiPrimitive, UiSlot],
  host: { 'data-host': '' },
  providers: [ContextNode],
  templateUrl: './error-screen.html',
})
export class WebsideErrorScreen {
  readonly error = input<AppError>();

  /** Inside the store's own frame already: a shared preview of the page. */
  readonly bare = input(false, { transform: booleanAttribute });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
  protected readonly countTo = countTo;
  protected readonly clearError = clearError;
  protected readonly UiToaster = UiToaster;
  protected readonly APP_TOASTER = APP_TOASTER;

  protected readonly router = useRouter();

  protected readonly state = asyncSetup(async () => {
    const { t } = useStoreI18n('components/variants/webside/ErrorScreen', MESSAGES);
    const { ogImageUrl } = useTenantBranding();
    const showDebug = isDevMode();
    useSeoMeta({
      title: t('error.page.title'),
      ogImage: () => ogImageUrl(),
      ogImageAlt: 'Page not found',
    });
    useHead({
      title: t('error.page.title'),
    });
    const helpfulTips = computed(() => {
      if (this.error()?.status === 404) {
        return [t('tip.check.url'), t('tip.use.search'), t('tip.go.home')];
      } else if (this.error()?.status === 500) {
        return [t('tip.server.error'), t('tip.try.again'), t('tip.contact.support')];
      }
      return [t('tip.general')];
    });
    const statusHeading = computed(() => {
      const status = this.error()?.status ?? 0;
      if (status === 404) return t('status.not.found');
      if (status >= 500) return t('status.server');
      return t('status.generic');
    });
    // The store's sections around it, for an address that is not there: any other
    // error is this file alone, whatever the store or its server can answer. In the
    // browser the page does not wait for them.
    const nuxtApp = useApp();
    // This page has no header or footer to read the store's settings, and a section
    // that shows them (the opening hours) sleeps until it is scrolled to: read here,
    // they are still what the server drew it with when it wakes.
    if (this.error()?.status === 404) useStoreSettings();
    const { page, sections } =
      this.error()?.status === 404
        ? await useBuilderSections('not-found', { hold: isServer || nuxtApp.isHydrating === true })
        : { page: signal(null), sections: signal<BuilderSection[]>([]) };
    return { t, showDebug, helpfulTips, statusHeading, page, sections };
  });
}
