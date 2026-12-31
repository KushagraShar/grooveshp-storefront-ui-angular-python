import { Component, computed, input, isDevMode, signal } from '@angular/core';
import { useApp } from '@core/app-context';
import type { AppError } from '@core/error';
import { onDestroy, onMounted, setup } from '@core/lifecycle';
import { isClient } from '@core/platform';
import { UiDynamic } from '@ui/core/dynamic';
import { useHtmlLanguage } from '@app/composables/use-html-language';
import { useTenantStore } from '@app/stores/tenant';
import { loadAgainOnce } from '@app/utils/load-again';
import { resolvePage } from '@app/utils/variant-registry';

/** How long that answer may take. */
const REDIRECT_CHECK_MS = 4000;

/** How long nothing is drawn meanwhile: after it the 404 shows, and a redirect that still comes is followed from there. */
const BLANK_MS = 600;

/**
 * What takes the place of the storefront when it fails. A thin shell on purpose: it is part of the first script of every
 * page, while the page a visitor reads (`components/error-screen.ts`) is fetched only once something failed. Logic belongs
 * here only when it must survive a script that cannot be fetched, like the second attempt below.
 */
@Component({
  selector: 'app-error-page',
  imports: [UiDynamic],
  host: { 'data-host': '' },
  template: `
    @if (vm(); as vm) {
      @if (error() && !vm.checkingRedirect()) {
        <ng-container [uiDynamic]="vm.body()" [uiDynamicProps]="{ error: error()! }" />
      }
    }
  `,
})
export class ErrorPage {
  readonly error = input<AppError>();

  protected readonly vm = setup(() => {
    // The error body resolves like every page body: the platform's unless
    // the tenant ships its own (`utils/variant-registry.ts`). Lazy either
    // way, so the entry chunk stays as thin as this shell.
    const tenantStore = useTenantStore();
    const body = computed(() => resolvePage('error', tenantStore.schemaName()));
    // `app.ts` does not render here, so the page's `<html lang dir>` is set here.
    useHtmlLanguage();
    // A direct visit to a gone address already passed the store's redirects
    // (`backend/app/gateway/store_redirects.py`) before the page was served. A link
    // inside the store did not: the browser drew the route itself and hit 404. Ask
    // the server once whether the address moves before showing the store's 404,
    // and let it answer the address when it does.
    const nuxtApp = useApp();
    const checkRedirect = isClient && !nuxtApp.isHydrating && this.error()?.status === 404;
    const checkingRedirect = signal(checkRedirect);
    let redirectCheck: AbortController | undefined;
    let showAnyway: ReturnType<typeof setTimeout> | undefined;
    onDestroy(() => {
      redirectCheck?.abort();
      clearTimeout(showAnyway);
    });
    // Transient server-render failures (the backend not ready for a few
    // seconds) reach the visitor as a 5xx error page even though the backend
    // recovers. Retry ONCE: a second request within the window is ignored, so
    // a real outage settles on this page instead of looping. Skipped in dev so
    // errors stay visible while debugging. Lives in the shell, not
    // `error-screen.ts`, so the retry fires even if the lazy chunk fails to load.
    onMounted(() => {
      const status = this.error()?.status ?? 0;
      if (!isDevMode() && status >= 500) {
        loadAgainOnce(30_000);
        return;
      }
      if (!checkRedirect) return;
      const controller = new AbortController();
      redirectCheck = controller;
      showAnyway = setTimeout(() => {
        checkingRedirect.set(false);
      }, BLANK_MS);
      void (async () => {
        try {
          // A route guard's 404 pushes the refused address right after `showError`
                    // (`core/routing/routes.ts`): wait one microtask so
                    // `window.location.href` already names that address.
          await Promise.resolve();
          if (controller.signal.aborted) return;
          const response = await fetch(window.location.href, {
            method: 'HEAD',
            redirect: 'manual',
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(REDIRECT_CHECK_MS)]),
          });
          if (controller.signal.aborted) return;
          if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
            window.location.reload();
            return;
          }
        } catch {
          // Network failure, no answer in time, or abort: settle on the store's 404 below.
        }
        if (!controller.signal.aborted) checkingRedirect.set(false);
      })();
    });
    return { body, checkingRedirect };
  });
}
