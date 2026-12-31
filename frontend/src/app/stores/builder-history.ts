import { computed, signal } from '@angular/core';
import { log } from '@core/log';
import { defineStore } from '@core/store';
import { parseVersionedType } from '@shared/builder/upgrade';
import { BUILDER_NEW_DOCUMENT_REVISION, BUILDER_THEME_DOCUMENT } from '@shared/constants/builder-editor';
import type { DocumentDetail, PaginatedVersionListList, VersionDetail, VersionList } from '@shared/openapi/types.gen';
import { zThemeSettings } from '@shared/theme/settings';
import type { BuilderWorkingCopy } from '@shared/types/builder-editor';
import { $api } from '@app/utils/api';
import { apiErrorBodyOf } from '@app/utils/api-error';
import { builderEditorBlocks } from '@app/utils/builder-editor-blocks';
import { readBuilderWorkingCopy } from '@app/utils/builder-working-copy';
import { useBuilderAutosaveStore } from './builder-autosave';
import { useBuilderEditorStore } from './builder-editor';

/** Where reading a document's history stands. */
export type BuilderHistoryStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * How putting a version back as the draft ended:
 * - `restored`: the draft is the version's and the editor shows it;
 * - `unsaved`: the editor's own changes are not saved yet (or Django refused
 *   them), so nothing was touched: a restore would put a version over
 *   changes nobody has stored;
 * - `conflict`: someone else saved the document since this editor opened it;
 *   the editor's conflict dialog (`Builder/ConflictDialog`) is open on it;
 * - `unreadable`: the version is in a format this editor cannot open (for
 *   the theme, settings it cannot read) or holds a block the builder no longer
 *   has, so it is not put back: Django would
 *   take it, and the editor could neither edit, draw nor publish it;
 * - `failed`: Django could not be asked, or refused.
 */
export type BuilderRestoreResult = 'restored' | 'unsaved' | 'conflict' | 'unreadable' | 'failed';

/**
 * The version history of one document the editor works on (the page, one of
 * its section groups or the theme: `documentsWith`): the saved and published
 * versions Django keeps, newest first, a page at a time. The draft (what the
 * editor is showing) and the live version are the document's own state
 * (`DocumentDetail`), not entries here: the panel draws them from the editor's
 * store. Nothing here is edited by the autosave; a version is only ever read,
 * named (`save`) or put back as the draft (`restore`).
 *
 * Browser only, like the editor's other stores.
 */
export const useBuilderHistoryStore = defineStore('builderHistory', () => {
  const documentKey = signal<string | undefined>(undefined);
  const versions = signal<readonly VersionList[]>([]);
  const status = signal<BuilderHistoryStatus>('idle');
  /** The pages of the history read so far, and how many there are. */
  const page = signal(0);
  const pages = signal(0);
  const loadingMore = signal(false);
  const hasMore = computed(() => page() < pages());
  /** The versions of this document found, when they were read, to be in a format this editor cannot open. */
  const unopened = signal<ReadonlySet<number>>(new Set());
  /** Those this editor cannot open, so not offered to put back: them, and every one that holds a block the builder no longer has, which the list says itself. */
  const unreadable = computed<ReadonlySet<number>>(
    () =>
      new Set([
        ...unopened(),
        ...versions()
          .filter(({ blockTypes }) =>
            blockTypes.some((type) => !builderEditorBlocks.has(parseVersionedType(type)?.type ?? type)),
          )
          .map(({ number }) => number),
      ]),
  );

  const versionsUrl = (key: string) => `/api/builder/documents/${encodeURIComponent(key)}/versions`;

  /** Reads the first page of a document's history. A read overtaken by another document's is dropped. */
  async function load(key: string): Promise<void> {
    if (documentKey() !== key) {
      documentKey.set(key);
      versions.set([]);
      page.set(0);
      pages.set(0);
      unopened.set(new Set());
      loadingMore.set(false);
    }
    // A page nobody has saved has no history to ask Django for.
    if (useBuilderEditorStore().opened()[key]?.meta.draftRevision === BUILDER_NEW_DOCUMENT_REVISION) {
      status.set('ready');
      return;
    }
    status.set(versions().length ? status() : 'loading');
    try {
      const first = await $api<PaginatedVersionListList>(versionsUrl(key));
      if (documentKey()! !== key) return;
      versions.set(first.results);
      page.set(1);
      pages.set(first.totalPages ?? 1);
      status.set('ready');
    } catch (error) {
      if (documentKey()! !== key) return;
      log.error({ action: 'builder:history_load', document: key, error });
      status.set('error');
    }
  }

  /** Reads the next page, older versions, below the ones shown. A read overtaken by another document's is dropped, failing or not. */
  async function more(): Promise<void> {
    const key = documentKey();
    if (!key || !hasMore() || loadingMore()) return;
    loadingMore.set(true);
    try {
      const next = await $api<PaginatedVersionListList>(versionsUrl(key), { query: { page: page() + 1 } });
      if (documentKey() !== key) return;
      versions.set([...versions(), ...next.results]);
      page.update((current) => current + 1);
    } catch (error) {
      if (documentKey() !== key) return;
      log.error({ action: 'builder:history_more', document: key, error });
      status.set('error');
    } finally {
      if (documentKey() === key) loadingMore.set(false);
    }
  }

  /**
   * A version's content as a working copy this build can draw, for the
   * preview. `undefined` when it is in a format this editor cannot open: a
   * theme whose settings this build cannot read too, since the preview would
   * otherwise draw it with the theme being edited. Rejects when Django
   * cannot be asked: the caller says so.
   */
  async function read(key: string, number: number): Promise<BuilderWorkingCopy | undefined> {
    if (documentKey() === key && unreadable().has(number)) return undefined;
    const version = await $api<VersionDetail>(`${versionsUrl(key)}/${number}`);
    const copy = readBuilderWorkingCopy(key, version.data, version.i18n);
    const readable = copy && (key !== BUILDER_THEME_DOCUMENT || zThemeSettings.safeParse(copy.draft.settings).success);
    if (readable) return copy;
    if (documentKey() === key) unopened.set(new Set([...unopened(), number]));
    return undefined;
  }

  /** A named save: what the editor shows is saved, then kept as a version, with a note. Rejects when it could not be saved, or Django refuses. */
  async function save(key: string, note: string): Promise<void> {
    if (!(await useBuilderAutosaveStore().settle([key])))
      throw new Error(`builder: ${key} is not saved, so no version of it was kept`);
    await $api(`/api/builder/documents/${encodeURIComponent(key)}/checkpoint`, { method: 'POST', body: { note } });
    await load(key);
  }

  /**
   * Puts a version back as the draft of the document. Always the draft,
   * never the live page: publishing is its own step. The version is read
   * first, and one this editor cannot open is not put back (`read`). What
   * is in the draft now is saved first, and kept as a version of its own
   * when it differs from what is live (`beforeRestore` is its note), so a
   * restore never costs work: the draft it replaces stays one click away in
   * this list.
   */
  async function restore(key: string, number: number, beforeRestore: string): Promise<BuilderRestoreResult> {
    const editor = useBuilderEditorStore();
    const autosave = useBuilderAutosaveStore();
    try {
      if (!(await read(key, number))) return 'unreadable';
      await autosave.save(key);
      const document = editor.opened()[key];
      if (!document || autosave.stateOf(key) !== 'saved') return 'unsaved';
      if (document.meta.hasUnpublishedChanges) {
        await $api(`/api/builder/documents/${encodeURIComponent(key)}/checkpoint`, {
          method: 'POST',
          body: { note: beforeRestore },
        });
      }
      const meta = await $api<DocumentDetail>(`${versionsUrl(key)}/${number}/restore`, {
        method: 'POST',
        headers: { 'If-Match': String(document.meta.draftRevision) },
      });
      // Their history is not ours to undo into: the restored draft is a new base.
      if (!editor.takeTheirs(key, meta)) return 'unreadable';
      autosave.settled(key);
      await load(key);
      return 'restored';
    } catch (error) {
      // Someone saved the document in between: the editor's own conflict dialog decides.
      if (apiErrorBodyOf(error)?.code === 'revision_conflict' && autosave.reportConflict(key, apiErrorBodyOf(error)))
        return 'conflict';
      log.error({ action: 'builder:restore', document: key, version: number, error });
      return 'failed';
    }
  }

  return { documentKey, versions, status, hasMore, loadingMore, unreadable, load, more, read, save, restore };
});
