import { Component, computed, input } from '@angular/core';
import { writableComputed } from '@core/reactivity';
import type { SelectItem as SelectMenuItem } from '@ui/core/select-items';
import type { ClassValue } from '@ui/core/tv';
import { UiSelectMenu } from '@ui/select-menu/select-menu';
import { parseBuilderDocumentKey } from '@shared/utils/builder-editor';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { MESSAGES } from './document-switcher.i18n';

@Component({
  selector: 'app-builder-document-switcher',
  imports: [UiSelectMenu],
  host: { 'data-host': '' },
  templateUrl: './document-switcher.html',
})
export class BuilderDocumentSwitcher {
  readonly rootClass = input<ClassValue>();

  protected readonly i18n = useStoreI18n('components/Builder/DocumentSwitcher', MESSAGES);
  private readonly builderLabels = useBuilderLabels();
  private readonly store = useBuilderEditorStore();
  private readonly builderEditorView = useBuilderEditorView();

  protected readonly items = computed<SelectMenuItem[][]>(() => {
    const templates = this.store
      .pages()
      .filter(({ kind }) => kind === 'template')
      .map(({ key }) => this.documentItem(key));
    const pages = this.store
      .pages()
      .filter(({ kind }) => kind === 'page')
      .map(({ key }) => this.documentItem(key));
    return [
      ...(templates.length ? [[{ type: 'label' as const, label: this.i18n.t('templates') }, ...templates]] : []),
      ...(pages.length ? [[{ type: 'label' as const, label: this.i18n.t('pages') }, ...pages]] : []),
    ];
  });

  protected readonly selected = writableComputed({
    get: () => this.builderEditorView.documentKey(),
    set: (key: string) => {
      if (key !== this.builderEditorView.documentKey()) void this.builderEditorView.openDocument(key);
    },
  });

  /** What the switcher shows for a document: a page type by its name, a page the store made by its address. */
  private documentItem(key: string): SelectMenuItem & { value: string } {
    const template = parseBuilderDocumentKey(key).kind === 'template';
    return {
      value: key,
      label: this.builderLabels.documentLabel(key),
      icon: template ? 'i-lucide-layout-template' : 'i-lucide-file-text',
    };
  }
}
