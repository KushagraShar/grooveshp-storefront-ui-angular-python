import { Component, computed } from '@angular/core';
import { useEventListener, useIntervalFn } from '@core/browser';
import { onDestroy } from '@core/lifecycle';
import { watch } from '@core/reactivity';
import { TranslatedText } from '@core/translated-text';
import { UiAlert } from '@ui/alert/alert';
import { UiSlot } from '@ui/core/slot';
import { BUILDER_PRESENCE_HEARTBEAT_MS } from '@shared/constants/builder-editor';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useBuilderPresenceStore } from '@app/stores/builder-presence';
import { MESSAGES } from './presence-notice.i18n';

type PresenceLine =
  | { key: string; kind: 'people'; text: string }
  | { key: string; kind: 'ownApp'; app: string; document: string }
  | { key: string; kind: 'otherApp'; app: string; name: string; document: string };

@Component({
  selector: 'app-builder-presence-notice',
  imports: [TranslatedText, UiAlert, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './presence-notice.html',
})
export class BuilderPresenceNotice {
  protected readonly i18n = useStoreI18n('components/Builder/PresenceNotice', MESSAGES);
  private readonly store = useBuilderEditorStore();
  private readonly presence = useBuilderPresenceStore();
  private readonly builderEditorView = useBuilderEditorView();
  private readonly builderLabels = useBuilderLabels();

  /** What this editor has open: the page, the section groups around it and the theme (`documentsWith`). */
  private readonly documents = computed(() => this.store.documentsWith(this.builderEditorView.documentKey()));

  /** The people on each document in one line, and a line for each AI app: one staff member may have several, beside themselves. */
  protected readonly lines = computed<PresenceLine[]>(() =>
    this.documents().flatMap((key) => {
      const entries = this.presence.others()[key] ?? [];
      if (!entries.length) return [];
      const document = this.builderLabels.documentLabel(key);
      const people = entries.filter((entry) => entry.agent === null);
      const apps = entries.filter((entry) => entry.agent !== null);
      const out: PresenceLine[] = [];
      if (people.length) {
        out.push({
          key: `${key}:people`,
          kind: 'people',
          text: this.i18n.t('line', { names: people.map(({ name }) => name).join(', '), document }, people.length),
        });
      }
      for (const app of apps) {
        const lineKey = `${key}:${app.id}:${app.agent}`;
        if (this.store.staffId() !== undefined && app.id === this.store.staffId()!) {
          out.push({ key: lineKey, kind: 'ownApp', app: app.agent!, document });
        } else {
          out.push({ key: lineKey, kind: 'otherApp', app: app.agent!, name: app.name, document });
        }
      }
      return out;
    }),
  );

  protected readonly title = computed(() =>
    this.lines().every((line) => line.kind === 'ownApp') ? this.i18n.t('titleOwnApp') : this.i18n.t('title'),
  );

  constructor() {
    // A beat now, and another every `BUILDER_PRESENCE_HEARTBEAT_MS`; a beat of its
    // own when the documents change, so a page opened is seen at once.
    useIntervalFn(() => this.presence.beat(this.documents()), BUILDER_PRESENCE_HEARTBEAT_MS, {
      immediateCallback: true,
    });
    watch(this.documents, (value) => this.presence.beat(value));
    // Leaving the editor lets go of the documents at once rather than after a lapse.
    useEventListener(window, 'pagehide', () => this.presence.leave());
    onDestroy(() => {
      void this.presence.leave();
    });
  }
}
