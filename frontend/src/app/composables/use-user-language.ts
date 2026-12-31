import { useApp, useState } from '@core/app-context';
import { log } from '@core/log';
import { useRouter } from '@core/routing/router';
import { useUserSession } from '@core/session';
import { localeFromPath } from '@shared/i18n/locale-from-path';
import { servedLocale } from '@shared/i18n/tenant-locales';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@app/i18n/locales';
import type { SupportedLocale } from '@app/i18n/locales';
import { useTenantStore } from '@app/stores/tenant';
import { $api } from '@app/utils/api';
import { useBuilderSurface } from './use-builder-canvas';
import { useSignedIn } from './use-signed-in';

/** The saves of a page, one after another: the last one the account gets is the last one chosen. */
const saves = new WeakMap<object, Promise<unknown>>();

/**
 * Single entry point for changing the user's preferred language.
 *
 * Wraps `useI18n().setLocale()` so that:
 * 1. the UI switches immediately,
 * 2. the authenticated user's `language_code` on the Django backend is
 *    kept in sync (PATCH → `/api/user/account/{id}`) so the next email is
 *    rendered under `translation.override(user.language_code)`.
 *
 * Use this composable from any place that lets the user change language
 * (header switcher, account settings, onboarding, etc.) — do NOT call
 * `useI18n().setLocale()` directly in user-facing code. A switch that is a
 * link to the page in the other language saves with `saveLanguage`.
 *
 * `useI18n()` is resolved inside each method rather than when the composable is
 * called, so that `plugins/setup.ts` can instantiate it.
 */
export function useUserLanguage() {
  const nuxtApp = useApp();
  const { user, loggedIn, error: unread, fetch } = useUserSession();
  const signedIn = useSignedIn();
  /**
   * The language chosen here that the account does not have: not yet, or not at
   * all when it could not be saved. `by` is the shopper, once the page knows
   * them. For as long as it stands the saved language does not decide.
   */
  const unsaved = useState<{ code: SupportedLocale; by?: number } | null>('language-unsaved', () => null);
  /** A save whose outcome the session does not show: it failed, which Django may have written all the same, or the session could not be read after it. */
  const unconfirmed = useState('language-unconfirmed', () => false);

  const isSupported = (code: string): code is SupportedLocale =>
    (SUPPORTED_LOCALES as readonly string[]).includes(code);

  const setLanguage = async (code: string): Promise<boolean> => {
    if (!isSupported(code)) return false;

    // `useApp().$i18n` can be read at any point of the app's life, also in
    // async callbacks (`watch` bodies in `plugins/setup.ts` after an `await`).
    const { $i18n } = useApp();
    // Before the page changes: the session can arrive while it does.
    unsaved.set({ code });
    await $i18n.setLocale(code);

    return saveLanguage(code);
  };

  /**
   * Keeps `code` as the signed-in shopper's language, without switching the
   * page: a switch that is a plain link saves with it. Nothing for a visitor,
   * which is said only once the session is known. It waits for the save before
   * it, so that what the account is compared with is what it has by then.
   */
  const saveLanguage = (code: SupportedLocale): Promise<boolean> => {
    unsaved.set({ code });
    const save = Promise.allSettled([saves.get(nuxtApp)]).then(() => persist(code));
    saves.set(nuxtApp, save);
    return save;
  };

  const persist = async (code: SupportedLocale): Promise<boolean> => {
    const member = await signedIn();
    // Another language was chosen while this one waited: that one is kept.
    if (unsaved()?.code !== code) return true;
    if (!member || !user()?.id || (user()!.languageCode === code && !unconfirmed())) {
      unsaved.set(null);
      return true;
    }
    unsaved.set({ code, by: user()!.id });
    unconfirmed.set(true);
    try {
      const form = new FormData();
      form.append('languageCode', code);
      await $api(`/api/user/account/${user()!.id}`, {
        method: 'PATCH',
        body: form,
      });
      await fetch();
      unconfirmed.set(Boolean(unread()));
      // Another may have been chosen meanwhile, and waits for its turn.
      if (unsaved()?.code === code) unsaved.set(null);
      return true;
    } catch (error) {
      log.error({ action: 'useUserLanguage:persist', code, error });
      return false;
    }
  };

  /**
   * The signed-in shopper's saved `language_code`, when `path` should be
   * shown in it: an address with a language prefix names its own language
   * (a link opened on purpose), and one without shows the saved one where
   * the store serves it. `null` when the address stays as it is, and in the
   * page editor's preview, which is not the shopper's visit.
   */
  const savedLanguageFor = (path: string): SupportedLocale | null => {
    const stored = user()?.languageCode;
    if (!loggedIn() || !stored || !isSupported(stored) || stored === DEFAULT_LOCALE) return null;
    if (localeFromPath(path) !== DEFAULT_LOCALE || useBuilderSurface() === 'canvas') return null;
    return servedLocale(stored, useTenantStore().config()) === stored ? stored : null;
  };

  /**
   * Shows the current page in the saved language (`savedLanguageFor`), after
   * a sign-in in the browser. A server render does it with a redirect
   * instead (`middleware/saved-language.ts`), so nothing is redrawn.
   * A language the shopper has just chosen here comes before the saved one.
   */
  const syncFromUser = async (): Promise<void> => {
    if (unsaved() && (unsaved()!.by === undefined || unsaved()!.by! === user()?.id)) return;
    const code = savedLanguageFor(useRouter().currentRoute().path);
    if (!code) return;
    // `useApp().$i18n`, as above: this runs after awaits.
    await useApp().$i18n.setLocale(code);
  };

  return { setLanguage, saveLanguage, savedLanguageFor, syncFromUser };
}
