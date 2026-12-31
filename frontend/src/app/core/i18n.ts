import { Injectable, computed, inject, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import {
  NOT_REOSLVED, compile, createCoreContext, datetime, fallbackWithLocaleChain, number, resolveValue, translate,
} from '@intlify/core-base';
import type { CoreContext } from '@intlify/core-base';
import { deepCopy } from '@intlify/shared';
import { DEFAULT_LOCALE, LOCALE_PROPERTIES, SUPPORTED_LOCALES } from '@app/i18n/locales';
import type { SupportedLocale } from '@app/i18n/locales';
import { GLOBAL_MESSAGES } from '@app/i18n/messages';
import { NUMBER_FORMATS } from '@app/i18n/number-formats';
import { useApp } from './app-context';
import { injectApp } from './injector';
import type { RouteLocation, RouteLocationRaw } from './routing/route-location';
import { AppRouter, resolveAddress } from './routing/router';
import { useRuntimeConfig } from './runtime-config';

export type Messages = { [key: string]: string | string[] | Messages | Messages[] };
export type MessagesByLocale = Partial<Record<SupportedLocale, Messages>>;
/** Values for the placeholders of a text, how many of something it is about, or a text to use when there is none. */
type TextArguments = [values?: Record<string, unknown> | unknown[] | number | string, ...rest: unknown[]];
export type Translate = (key: string | number, ...args: TextArguments) => string;

export interface LocaleObject {
  code: SupportedLocale;
  name: string;
  language: string;
  dir: 'ltr' | 'rtl';
  flag: string;
}
const LOCALES: LocaleObject[] = SUPPORTED_LOCALES.map(code => ({ code, ...LOCALE_PROPERTIES[code] }));

/** The texts of one place, in every language, with the application's own behind them. */
export class Texts {
  private readonly messages = signal<Record<string, Messages>>({});
  /** intlify's own state for these texts. Made again when a text or the language changes. */
  private readonly context: Signal<CoreContext>;

  constructor(readonly locale: Signal<SupportedLocale>, messages: MessagesByLocale, private readonly behind?: Texts) {
    this.messages.set(messages as Record<string, Messages>);
    this.context = computed(() => createCoreContext({
      locale: this.locale(), fallbackLocale: DEFAULT_LOCALE, messages: this.messages(), numberFormats: NUMBER_FORMATS,
      messageCompiler: compile, messageResolver: resolveValue, localeFallbacker: fallbackWithLocaleChain,
      missingWarn: false, fallbackWarn: false, warnHtmlMessage: false, unresolving: true,
    } as never) as unknown as CoreContext);
  }

  /** The text of `key`: `t('cart.items', { count })`, `t('cart.items', count)`. The key itself when there is none. */
  readonly t = (key: string | number, ...args: TextArguments): string => {
    const text = this.resolve(String(key), args);
    return text ?? String(key);
  };

  protected resolve(key: string, args: readonly unknown[]): string | undefined {
    const text = (translate as (...given: unknown[]) => string | number)(this.context(), key, ...args);
    if (text === NOT_REOSLVED) return this.behind?.resolve(key, args);
    return String(text);
  }

  /** Whether there is a text for `key` in the language (or in `locale`). */
  readonly te = (key: string, locale: string = this.locale()): boolean => {
    const found = resolveValue(this.messages()[locale], key);
    return typeof found === 'string' || (found !== null && typeof found === 'object');
  };

  /** What is written under `key`, a list or a group of texts as it is; {@link rt} makes a text of a part. */
  readonly tm = (key: string): any => {
    for (const locale of [this.locale(), DEFAULT_LOCALE]) {
      const found = resolveValue(this.messages()[locale], key);
      if (found !== null && found !== undefined) return found;
    }
    return this.behind?.tm(key) ?? {};
  };

  /** Fills in a text of {@link tm}. */
  readonly rt = (message: string, ...args: TextArguments): string => {
    const [values, ...rest] = args;
    const options = typeof rest.at(-1) === 'object' ? rest.at(-1) as object : {};
    return String((translate as (...given: unknown[]) => string)(this.context(), message, values ?? {}, { ...options, resolvedMessage: true }));
  };

  /** A number as the language writes it, by a format's name (`currency`) or by options. */
  readonly n = (value: number, format?: string | object, localeOrOptions?: string | object): string =>
    String((number as (...given: unknown[]) => string)(this.context(), value, ...[format, localeOrOptions].filter(part => part !== undefined)));

  /** A date as the language writes it. */
  readonly d = (value: Date | number | string, options?: Intl.DateTimeFormatOptions): string =>
    String((datetime as (...given: unknown[]) => string)(this.context(), value, ...(options ? [options] : [])));

  readonly getLocaleMessage = (locale: string): Messages => this.messages()[locale] ?? {};

  setLocaleMessage = (locale: string, messages: Messages): void => this.write(locale, messages);

  /** Lays `messages` over those of the language. */
  mergeLocaleMessage = (locale: string, messages: Messages): void => {
    const merged = {};
    deepCopy(this.getLocaleMessage(locale), merged);
    deepCopy(messages, merged);
    this.write(locale, merged);
  };

  /** Not one of the two above: each may be wrapped (`plugins/text-overrides.ts`), and must not run the other's wrapper. */
  private write(locale: string, messages: Messages): void {
    this.messages.update(all => ({ ...all, [locale]: messages }));
  }

  readonly locales: Signal<LocaleObject[]> = signal(LOCALES).asReadonly();
  readonly localeProperties: Signal<LocaleObject> = computed(() => LOCALES.find(({ code }) => code === this.locale())!);

  /** Shows the page on screen in another language. */
  readonly setLocale = async (locale: SupportedLocale): Promise<void> => {
    if (locale === this.locale()) return;
    const router = injectApp(AppRouter);
    await router.push(router.currentPath(locale));
  };
}

/** The application's texts and its language, which is the address's. */
@Injectable({ providedIn: 'root' })
export class I18n extends Texts {
  private readonly shown: ReturnType<typeof signal<SupportedLocale>>;
  private readonly loaded = new Set<SupportedLocale>();

  constructor() {
    const locale = signal(inject(AppRouter).locale());
    super(locale.asReadonly(), {});
    this.shown = locale;
  }

  /** Fetches the texts of a language, and those of the default language, which stand in for missing ones. */
  async load(locale: SupportedLocale): Promise<void> {
    await Promise.all([...new Set([locale, DEFAULT_LOCALE])].filter(code => !this.loaded.has(code)).map(async (code) => {
      const messages = await GLOBAL_MESSAGES[code]();
      if (this.loaded.has(code)) return;
      this.loaded.add(code);
      this.setLocaleMessage(code, messages);
    }));
  }

  /** Changes the language for a navigation that leads to another one. */
  async change(locale: SupportedLocale): Promise<void> {
    const oldLocale = this.locale();
    if (locale === oldLocale) return;
    await this.load(locale);
    await useApp().callHook('i18n:beforeLocaleSwitch', { newLocale: locale, oldLocale });
    this.shown.set(locale);
  }
}

/** The application's texts. */
export const useI18n = (): I18n => injectApp(I18n);

/** A component's own texts, with the application's behind them. */
export function useComponentI18n(messages: MessagesByLocale): Texts {
  const global = useI18n();
  return new Texts(global.locale, messages, global);
}

// ---- addresses by language ---------------------------------------------------------------------------------------------------

type LocalePath = (to: RouteLocationRaw, locale?: SupportedLocale) => string;

/** The path of a page in the language on screen, or another: `localePath('cart')`, `localePath({ name, params, query })`. */
export function useLocalePath(): LocalePath {
  const router = injectApp(AppRouter);
  return (to, locale) => router.localePath(to, locale);
}

/** {@link useLocalePath}, as a resolved address. */
export function useLocaleRoute(): (to: RouteLocationRaw, locale?: SupportedLocale) => RouteLocation {
  const localePath = useLocalePath();
  return (to, locale) => resolveAddress(localePath(to, locale));
}

/** The address of the page on screen in another language: '' for one that is no page. */
export function useSwitchLocalePath(): (locale: SupportedLocale) => string {
  const router = injectApp(AppRouter);
  return locale => router.switchLocalePath(locale);
}

export interface LocaleHead {
  htmlAttrs: { lang: string; dir: string };
  link: { id: string; rel: 'alternate' | 'canonical'; href: string; hreflang?: string }[];
  meta: { id: string; property: string; content: string }[];
}

/** What the document head says about languages: the page's own, its addresses in the others, and which one is canonical. */
export function useLocaleHead(): Signal<LocaleHead> {
  const router = injectApp(AppRouter);
  const i18n = useI18n();
  const url = useRuntimeConfig().public.i18n.baseUrl;
  const at = (locale: SupportedLocale) => url + new URL(router.switchLocalePath(locale), url).pathname.replace(/\/$/, '');
  const ogLocale = (language: string) => language.replace(/-/g, '_');
  return computed(() => {
    const current = i18n.localeProperties();
    // A language stands for all its regions too: `el` beside `el-GR`.
    const alternates = LOCALES.flatMap(({ code, language }) =>
      [language.split('-')[0]!, language].map(hreflang => ({ id: `i18n-alt-${hreflang}`, rel: 'alternate' as const, href: at(code), hreflang })));
    return {
      htmlAttrs: { lang: current.language, dir: current.dir },
      link: [
        ...alternates,
        { id: 'i18n-xd', rel: 'alternate', href: at(DEFAULT_LOCALE), hreflang: 'x-default' },
        { id: 'i18n-can', rel: 'canonical', href: at(current.code) },
      ],
      meta: [
        { id: 'i18n-og-url', property: 'og:url', content: at(current.code) },
        { id: 'i18n-og', property: 'og:locale', content: ogLocale(current.language) },
        ...LOCALES.filter(({ code }) => code !== current.code)
          .map(({ language }) => ({ id: `i18n-og-alt-${language}`, property: 'og:locale:alternate', content: ogLocale(language) })),
      ],
    };
  });
}
