import { computed, signal } from '@angular/core';
import { onDestroy, onMounted } from '@core/lifecycle';
import { log } from '@core/log';
import { useUserSession } from '@core/session';
import { useToast } from '@ui/toast/use-toast';
import type { UserDataExport } from '@shared/openapi/types.gen';
import { $api } from '@app/utils/api';
import { callAuthChangeHook, reauthenticationRequiredFrom, SYNTHETIC_EXPIRED_SESSION } from '@app/utils/auth';
import { useApiError } from './use-api-error';
import type { ToastInput } from './use-recovery-codes';

/**
 * What Django asks the shopper to type before it schedules the deletion of
 * the account: the literal `DELETE`
 * (`DeleteAccountRequestSerializer.validate_confirmation`,
 * `src/user/serializers/account.py`; any other text is answered with the
 * `delete_confirmation_mismatch` code).
 */
export const DELETE_ACCOUNT_CONFIRMATION = 'DELETE';

/** How often a data export still being made is looked at again. */
const EXPORT_POLL_MS = 3000;

/**
 * The privacy page's two jobs, the same in every drawing of it:
 *
 * - the shopper's data export: the latest one (`latest`), asked for with
 *   `requestExport` (the mail with the link follows), looked at again every
 *   few seconds while it is pending or being made (`isProcessing`), and
 *   saved with `openDownload` once it is ready (`isReady`), fetched through
 *   the session so a refusal is told on this page;
 * - deleting the account: a dialog (`isDeleteModalOpen`) the shopper
 *   confirms by typing `DELETE` (`canConfirmDelete`); the tab then signs
 *   out as any sign-out does, to the home page. Django asks a shopper
 *   who has not confirmed it is them lately to do so first (403
 *   `reauthentication_required` with the ways this account has): that
 *   refusal goes through `auth:change` as allauth's own 401 does
 *   (`reauthenticationRequiredFrom`), so the auth plugin sends the shopper
 *   to confirm and back here.
 *
 * `toasts` dresses the two success toasts; failures go through
 * `useApiError` under `titles`.
 */
export function useAccountPrivacy(options: {
  toasts: { exportRequested: () => ToastInput; deletionScheduled: () => ToastInput };
  titles: {
    exportFailed: () => string;
    downloadFailed: () => string;
    downloadExpired: () => string;
    deleteFailed: () => string;
  };
}) {
  const toast = useToast();
  const { notify } = useApiError();
  const { user, loggedIn } = useUserSession();

  const uid = computed(() => user()?.id);

  const exports = signal<UserDataExport[]>([]);
  const fetchingExports = signal(false);
  const requesting = signal(false);

  const latest = computed(() => exports()[0] ?? null);

  const isProcessing = computed(() => latest()?.status === 'pending' || latest()?.status === 'processing');

  const isReady = computed(() => latest()?.status === 'ready');

  async function loadExports() {
    if (!uid()) return;
    fetchingExports.set(true);
    try {
      const res = await $api(`/api/user/account/${uid()!}/data-exports`);
      exports.set((res?.results ?? []) as UserDataExport[]);
    } catch (error) {
      log.error({ action: 'privacy:loadExports', error });
    } finally {
      fetchingExports.set(false);
    }
  }

  let pollHandle: ReturnType<typeof setTimeout> | null = null;
  const stopPolling = () => {
    if (pollHandle) {
      clearTimeout(pollHandle);
      pollHandle = null;
    }
  };
  const pollExports = () => {
    stopPolling();
    if (!isProcessing()) return;
    pollHandle = setTimeout(async () => {
      await loadExports();
      if (isProcessing()) pollExports();
    }, EXPORT_POLL_MS);
  };

  const requestExport = async () => {
    if (!uid() || requesting()) return;
    requesting.set(true);
    try {
      await $api(`/api/user/account/${uid()!}/request-data-export`, {
        method: 'POST',
      });
      toast.add(options.toasts.exportRequested());
      await loadExports();
      pollExports();
    } catch (error) {
      log.error({ action: 'privacy:requestExport', error });
      notify('privacy:request-export', error, { title: options.titles.exportFailed() });
    } finally {
      requesting.set(false);
    }
  };

  const openDownload = async () => {
    const exportId = latest()?.id;
    if (!uid() || exportId === undefined) return;
    try {
      const bundle = await $api<Blob>(`/api/user/account/${uid()!}/data-exports/${exportId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(bundle);
      const link = document.createElement('a');
      link.href = url;
      link.download = `data-export-${exportId}.json`;
      link.click();
      // After the click: the browser reads the blob once the download starts.
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) {
      log.error({ action: 'privacy:downloadExport', error });
      // A blob response holds Django's reason as a Blob, so the status names it.
      const status = (error as { status?: number }).status;
      // The page loaded it as ready; show what it is now, with "request again".
      if (status === 410) {
        exports.set(exports().map((row) => (row.id === exportId ? { ...row, status: 'expired' } : row)));
      }
      notify('privacy:download-export', error, {
        title: options.titles.downloadFailed(),
        fallback: status === 410 ? options.titles.downloadExpired() : undefined,
      });
    }
  };

  const isDeleteModalOpen = signal(false);
  const confirmText = signal('');
  const deleting = signal(false);

  const canConfirmDelete = computed(() => confirmText() === DELETE_ACCOUNT_CONFIRMATION && !deleting());

  const onOpenModal = () => {
    confirmText.set('');
    isDeleteModalOpen.set(true);
  };

  const onConfirmDelete = async () => {
    if (!uid() || !canConfirmDelete()) return;
    deleting.set(true);
    try {
      await $api(`/api/user/account/${uid()!}/delete-account`, {
        method: 'POST',
        body: { confirmation: DELETE_ACCOUNT_CONFIRMATION },
      });
      toast.add(options.toasts.deletionScheduled());
      isDeleteModalOpen.set(false);
      // The server ended the session with the deletion. The tab ends it as any
      // sign-out: what it keeps goes, and the shopper is taken home.
      await callAuthChangeHook(SYNTHETIC_EXPIRED_SESSION, { explicit: true });
    } catch (error) {
      const confirmFirst = reauthenticationRequiredFrom(error);
      if (confirmFirst) {
        isDeleteModalOpen.set(false);
        await callAuthChangeHook(confirmFirst);
        return;
      }
      log.error({ action: 'privacy:deleteAccount', error });
      notify('privacy:delete-account', error, { title: options.titles.deleteFailed() });
    } finally {
      deleting.set(false);
    }
  };

  onMounted(async () => {
    if (!loggedIn()) return;
    await loadExports();
    if (isProcessing()) pollExports();
  });

  onDestroy(stopPolling);

  return {
    latest,
    isProcessing,
    isReady,
    requesting,
    requestExport,
    openDownload,
    isDeleteModalOpen,
    confirmText,
    deleting,
    canConfirmDelete,
    onOpenModal,
    onConfirmDelete,
  };
}
