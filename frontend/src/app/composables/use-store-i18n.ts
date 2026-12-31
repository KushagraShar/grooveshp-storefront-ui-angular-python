import { useComponentI18n } from '@core/i18n';
import type { MessagesByLocale, Texts } from '@core/i18n';
import { watch } from '@core/reactivity';
import { mergeStoreTexts } from '@app/utils/text-overrides';
import { useTextOverrides } from './use-text-overrides';

/**
 * The texts of a component that has its own (`<name>.i18n.ts`), with the store's replacement texts for that component merged
 * over them (`mergeStoreTexts`), and the application's behind both.
 *
 * `namespace` is the id the text catalogue and the store's editor give the component's texts: `components/Error`.
 *
 * Merges for the language on screen now, and again whenever it changes or its replacement texts arrive. With none the only
 * cost is the watcher reading the state.
 */
export function useStoreI18n(namespace: string, messages: MessagesByLocale): Texts {
  const texts = useComponentI18n(messages);
  const overrides = useTextOverrides();

  watch(
    () => overrides()?.[texts.locale()]?.[namespace],
    own => mergeStoreTexts(texts, texts.locale(), namespace, own),
    { immediate: true },
  );
  return texts;
}
