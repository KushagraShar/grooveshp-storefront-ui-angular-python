import type { Messages } from '@core/i18n';
import type { SupportedLocale } from './locales';

/** The application's texts, each language in a script of its own that is fetched when the language is first shown. */
export const GLOBAL_MESSAGES: Record<SupportedLocale, () => Promise<Messages>> = {
  el: () => import('./messages/el').then(file => file.MESSAGES),
  en: () => import('./messages/en').then(file => file.MESSAGES),
};
