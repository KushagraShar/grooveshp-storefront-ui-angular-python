import { signal } from '@angular/core';
import { log } from '@core/log';
import { defineStore } from '@core/store';
import type { PreviewLink, PreviewLinkCreated } from '@shared/openapi/types.gen';
import { $api } from '@app/utils/api';
import { useBuilderAutosaveStore } from './builder-autosave';
import { useBuilderEditorStore } from './builder-editor';

/** Where reading the share links stands. */
export type BuilderShareStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * The share-preview links of the store: the ones that still open, made from
 * the editor. A link freezes the SAVED drafts of the documents it names, so
 * making one first saves what the editor holds; the link's token is in the
 * answer that makes it and nowhere else.
 *
 * Browser only, like the editor's other stores.
 */
export const useBuilderShareStore = defineStore('builderShare', () => {
  const links = signal<readonly PreviewLink[]>([]);
  const status = signal<BuilderShareStatus>('idle');

  async function load(): Promise<void> {
    status.set(links().length ? status() : 'loading');
    try {
      links.set(await $api<PreviewLink[]>('/api/builder/preview-links'));
      status.set('ready');
    } catch (error) {
      log.error({ action: 'builder:share_load', error });
      status.set('error');
    }
  }

  /**
   * Makes a link to the drafts of `documents`. Answers `'unsaved'`, having
   * made nothing, while the editor's own changes to them are not saved (the
   * link would not show them), and `'conflict'` when a draft moved since the
   * person reviewed it (the editor's conflict dialog has it). Rejects when
   * Django refuses a draft or cannot be asked: the caller says so.
   */
  async function create(
    documents: readonly string[],
    note: string,
  ): Promise<PreviewLinkCreated | 'unsaved' | 'conflict'> {
    const autosave = useBuilderAutosaveStore();
    await Promise.all(documents.map((key) => autosave.save(key)));
    if (documents.some((key) => autosave.stateOf(key) !== 'saved')) return 'unsaved';
    const revisions = useBuilderEditorStore().revisionsOf(documents);
    try {
      const link = await $api<PreviewLinkCreated>('/api/builder/preview-links', {
        method: 'POST',
        body: { documents, revisions, ...(note && { note }) },
      });
      await load();
      return link;
    } catch (error) {
      if (await autosave.reportReviewConflict(revisions, error)) return 'conflict';
      throw error;
    }
  }

  /** Ends a link at once. Rejects when Django cannot be asked. */
  async function revoke(id: number): Promise<void> {
    await $api(`/api/builder/preview-links/${id}`, { method: 'DELETE' });
    links.set(links().filter((link) => link.id !== id));
  }

  return { links, status, load, create, revoke };
});
