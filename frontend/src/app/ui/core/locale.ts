import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { useRouter } from '@core/routing/router';
import { LOCALE_PROPERTIES } from '@app/i18n/locales';
import type { SupportedLocale } from '@app/i18n/locales';
import { el } from './locale/el';
import { en } from './locale/en';
import type { UiMessages } from './locale/en';

const MESSAGES: Record<SupportedLocale, UiMessages> = { el, en };

/** `'modal.close'`, `'selectMenu.noData'`... */
export type UiMessageKey = { [G in keyof UiMessages]: `${G}.${keyof UiMessages[G] & string}` }[keyof UiMessages];

export interface UiLocale {
  code: Signal<SupportedLocale>;
  dir: Signal<'ltr' | 'rtl'>;
  /** A text of the UI components in the page's language, its `{name}` placeholders filled from `params`. */
  t: (key: UiMessageKey, params?: Readonly<Record<string, string | number>>) => string;
}

/** The language of the UI components' own texts: that of the page. */
export function useLocale(): UiLocale {
  const code = useRouter().locale;
  return {
    code,
    dir: computed(() => LOCALE_PROPERTIES[code()].dir),
    t: (key, params) => {
      const [group, name] = key.split('.') as [string, string];
      const text = (MESSAGES[code()] as Record<string, Record<string, string>>)[group]![name]!;
      return text.replace(/\{(\w+)\}/g, (placeholder, param: string) => String(params?.[param] ?? placeholder));
    },
  };
}
