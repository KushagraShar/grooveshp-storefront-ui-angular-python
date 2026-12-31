import { Component, computed } from '@angular/core';
import { UiBadge } from '@ui/badge/badge';
import { UiSlot } from '@ui/core/slot';
import { UiSelect } from '@ui/select/select';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { DEFAULT_LOCALE } from '@app/i18n/locales';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { builderMissingTranslations } from '@app/utils/builder-translation';
import { toUiLocales } from '@app/utils/ui-locales';
import { MESSAGES } from './locale-switcher.i18n';

@Component({
  selector: 'app-builder-locale-switcher',
  imports: [UiBadge, UiSelect, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './locale-switcher.html',
})
export class BuilderLocaleSwitcher {
  /**
   * The language being edited, for a store that serves more than one: the
   * draft's (every document is written in `DEFAULT_LOCALE`), or another one
   * the store serves, written as its translation. It changes the preview and
   * the settings form together (`useBuilderEditorView().locale`). Each
   * language other than the draft's says how many settings of this page still
   * need translating into it. On a phone the bar has room for its code alone.
   */
  protected readonly i18n = useStoreI18n('components/Builder/LocaleSwitcher', MESSAGES);

  protected readonly tenantStore = useTenantStore();
  private readonly store = useBuilderEditorStore();
  protected readonly builderEditorView = useBuilderEditorView();

  /** The draft's language first, then the others the store serves. */
  private readonly locales = computed(() =>
    toUiLocales([DEFAULT_LOCALE, ...this.tenantStore.availableLocales().filter((served) => served !== DEFAULT_LOCALE)]),
  );

  protected readonly items = computed(() =>
    this.locales().map((entry) => ({
      label: entry.name,
      value: entry.code,
      description: entry.code === DEFAULT_LOCALE ? this.i18n.t('original') : undefined,
      missing: this.missingIn(entry.code),
    })),
  );

  /** How many settings of this page still need a translation into a language. */
  private missingIn(code: string): number {
    const document = this.store.opened()[this.builderEditorView.documentKey()];
    return document && code !== DEFAULT_LOCALE
      ? builderMissingTranslations(document.copy, code, builderEditorBlocks)
      : 0;
  }

  protected choose(next: unknown): void {
    const found = [DEFAULT_LOCALE, ...this.tenantStore.availableLocales()].find((code) => code === next);
    if (found) void this.builderEditorView.setLocale(found);
  }

  protected readonly chosenLabel = computed(
    () => this.items().find(({ value }) => value === this.builderEditorView.locale())?.label,
  );
}
