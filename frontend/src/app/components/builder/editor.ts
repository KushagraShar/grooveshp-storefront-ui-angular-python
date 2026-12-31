import { Component, computed, input, output, signal } from '@angular/core';
import { useEventListener, useMediaQuery, useTimeoutFn } from '@core/browser';
import { nextRender, onDestroy, onMounted, setup } from '@core/lifecycle';
import { watch, writableComputed } from '@core/reactivity';
import { useAnnouncer } from '@core/routing/route-announcer';
import { UiAlert } from '@ui/alert/alert';
import { UiButton } from '@ui/button/button';
import { defineShortcuts } from '@ui/core/shortcuts';
import { UiSlot } from '@ui/core/slot';
import { UiDashboardGroup } from '@ui/dashboard-group/dashboard-group';
import { UiDashboardPanel } from '@ui/dashboard-panel/dashboard-panel';
import { UiDashboardSidebar } from '@ui/dashboard-sidebar/dashboard-sidebar';
import { UiEmpty } from '@ui/empty/empty';
import { UiTabs } from '@ui/tabs/tabs';
import { useToast } from '@ui/toast/use-toast';
import {
  BUILDER_EDITOR_HOME_DOCUMENT,
  BUILDER_OUTLINE_PANE,
  BUILDER_SESSION_WARNING_MS,
  BUILDER_SETTINGS_PANE,
} from '@shared/constants/builder-editor';
import type { BuilderSessionInfo } from '@shared/schemas/builder-session';
import { parseBuilderDocumentKey } from '@shared/utils/builder-editor';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useBuilderSelection } from '@app/composables/use-builder-selection';
import { usePageHold } from '@app/composables/use-page-hold';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderAssistantStore } from '@app/stores/builder-assistant';
import { useBuilderAutosaveStore } from '@app/stores/builder-autosave';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useBuilderLibraryStore } from '@app/stores/builder-library';
import { findBuilderNode } from '@app/utils/builder-outline';
import { withGreekKeys } from '@app/utils/greek-keys';
import { BuilderAssistant } from './assistant';
import { BuilderCanvas } from './canvas';
import { BuilderConflictDialog } from './conflict-dialog';
import { MESSAGES } from './editor.i18n';
import { BuilderInspector } from './inspector';
import { BuilderLibrary } from './library';
import { BuilderNodeActions } from './node-actions';
import { BuilderOutline } from './outline';
import { BuilderPresenceNotice } from './presence-notice';
import { BuilderRecoveryNotice } from './recovery-notice';
import { BuilderTopBar } from './top-bar';
import { BuilderWhatsNew } from './whats-new';

@Component({
  selector: 'app-builder-editor',
  imports: [
    BuilderAssistant,
    BuilderCanvas,
    BuilderConflictDialog,
    BuilderInspector,
    BuilderLibrary,
    BuilderNodeActions,
    BuilderOutline,
    BuilderPresenceNotice,
    BuilderRecoveryNotice,
    BuilderTopBar,
    BuilderWhatsNew,
    UiAlert,
    UiButton,
    UiDashboardGroup,
    UiDashboardPanel,
    UiDashboardSidebar,
    UiEmpty,
    UiSlot,
    UiTabs,
  ],
  host: { 'data-host': '' },
  templateUrl: './editor.html',
})
export class BuilderEditor {
  readonly session = input.required<BuilderSessionInfo>();

  readonly signOut = output<void>();

  protected readonly BUILDER_OUTLINE_PANE = BUILDER_OUTLINE_PANE;
  protected readonly BUILDER_EDITOR_HOME_DOCUMENT = BUILDER_EDITOR_HOME_DOCUMENT;
  protected readonly BUILDER_SETTINGS_PANE = BUILDER_SETTINGS_PANE;

  protected readonly vm = setup(() => {
    const { t } = useStoreI18n('components/Builder/Editor', MESSAGES);
    const store = useBuilderEditorStore();
    const autosave = useBuilderAutosaveStore();
    const assistant = useBuilderAssistantStore();
    const toast = useToast();
    const { documentKey, settingAsked, openDocument } = useBuilderEditorView();
    const { selection, move } = useBuilderSelection();
    const { nodeLabel, documentLabel } = useBuilderLabels();
    /**
     * A pane as a drawer, below the width that fits it beside the preview. From
     * that width up the drawer is hidden by its styles alone: one open there is a
     * dialog nobody sees, which hides the whole editor from a screen reader. The
     * query is Tailwind's `lg` turned round, in rem as it is there: in pixels the
     * two part for staff with a larger browser font, whose buttons open nothing.
     */
    const drawers = useMediaQuery('(width < 64rem)');
    function drawer() {
      const opened = signal(false);
      return writableComputed({
        get: () => drawers() && opened(),
        set: (value: boolean) => {
          opened.set(value && drawers());
        },
      });
    }
    const outlineOpen = drawer();
    const settingsOpen = drawer();
    // The assistant lives in the settings pane, beside the settings: whatever opens
    // it (the shortcut, the buttons, the canvas) opens that drawer on a narrow screen.
    const pane = writableComputed({
      get: () => (assistant.open() ? 'assistant' : 'settings'),
      set: (value: string) => {
        assistant.open.set(value === 'assistant');
      },
    });
    const paneTabs = computed(() => [
      { label: t('settings.title'), value: 'settings', icon: 'i-lucide-sliders-horizontal' },
      { label: t('assistant'), value: 'assistant', icon: 'i-lucide-sparkles' },
    ]);
    watch(
      () => assistant.focusRequests(),
      () => {
        settingsOpen.set(true);
      },
    );
    // A setting asked for on the canvas is shown in the settings, wherever they are.
    watch(settingAsked, (asked) => {
      if (!asked) return;
      pane.set('settings');
      settingsOpen.set(true);
    });
    onMounted(() => {
      if (store.canEdit()) void assistant.load();
    });
    // Picking another section gives the assistant's ask back to the section.
    watch(
      () => selection() && `${selection()!.documentKey}/${selection()!.nodeId}`,
      () => {
        assistant.wholePage.set(false);
      },
    );
    // The library opens over everything: on a narrow screen the drawer it was
    // opened from closes, so what is added lands in view of the preview.
    const library = useBuilderLibraryStore();
    onDestroy(() => {
      assistant.reset();
      assistant.dropGiven();
      library.reset();
    });
    watch(
      () => library.target(),
      (target) => {
        if (!target) return;
        outlineOpen.set(false);
        settingsOpen.set(false);
      },
    );
    /** The preview fills its pane edge to edge; the states before it keep the panel's padding. The panel's own least height is the window's, which under the top bar would leave its end out of sight. */
    const previewPanelUi = computed(() => ({
      root: 'min-h-0',
      ...(store.status() === 'ready' && { body: 'gap-0 overflow-hidden p-0 sm:gap-0 sm:p-0' }),
    }));
    watch(
      () => this.session().staff,
      (staff) => {
        store.staffId.set(staff.id);
        store.role.set(staff.role);
      },
      { immediate: true },
    );
    watch(documentKey, (key) => store.open(key), { immediate: true });
    /** Undo and redo land on the document they changed, so the change is in view. */
    async function step(direction: 'undo' | 'redo'): Promise<void> {
      const key = direction === 'undo' ? store.undo() : store.redo();
      if (key && parseBuilderDocumentKey(key).kind !== 'group' && key !== documentKey()) await openDocument(key);
    }
    // Not while typing: a text field keeps its own undo (`usingInput` is off).
    defineShortcuts(
      computed(() =>
        withGreekKeys({
          meta_z: store.canUndo() ? () => step('undo') : undefined,
          meta_shift_z: store.canRedo() ? () => step('redo') : undefined,
          meta_y: store.canRedo() ? () => step('redo') : undefined,
          // Also while typing: it is how the prompt is reached from anywhere.
          meta_k: store.canEdit() ? { usingInput: true, handler: () => assistant.show() } : undefined,
          alt_arrowup: selection()?.canMoveUp && store.canEdit() ? () => move(-1) : undefined,
          alt_arrowdown: selection()?.canMoveDown && store.canEdit() ? () => move(1) : undefined,
        }),
      ),
    );
    // Every move is said, however it was made (the toolbar, a shortcut, a drag
    // in the outline): where the node went, of how many. The same words twice
    // in a row are cleared first, or the live region would not change.
    const announcer = useAnnouncer();
    watch(
      () => store.moved(),
      async (moved) => {
        const draft = moved && store.opened()[moved.documentKey]?.copy.draft;
        const node = moved && draft ? findBuilderNode(draft, moved.nodeId) : undefined;
        if (!moved || !node) return;
        const text = t('moved', { name: nodeLabel(node), position: moved.index + 1, count: moved.count });
        if (announcer.message() === text) {
          announcer.set('');
          await nextRender();
        }
        announcer.polite(text);
      },
    );
    // A plan that waits for the person's answer is said once, as it comes, here where something always
    // stands: the panel that shows it may be closed. Whoever is in the panel is taken to the plan by it.
    // The notice passes, or it would cover a phone's menu; the bar's button goes on saying it (`TopBar`).
    let planNotice: string | undefined;
    /** Takes back the notice this editor put up, and no other: `remove` takes away what has the id 200 ms later, a notice made since too. */
    function takeBackPlanNotice(): void {
      if (planNotice !== undefined) toast.remove(planNotice);
      planNotice = undefined;
    }
    const assistantShown = computed(() => assistant.open() && (!drawers() || settingsOpen()));
    watch(
      () => assistant.review() !== undefined,
      (arrived) => {
        if (!arrived) return;
        if (!assistantShown()) {
          planNotice = toast.add({
            title: t('planWaits.title'),
            description: t('planWaits.description', { page: documentLabel(assistant.review()!.documentKey) }),
            color: 'info',
            icon: 'i-lucide-sparkles',
            actions: [
              { label: t('planWaits.open'), color: 'info', variant: 'outline', onClick: () => assistant.show() },
            ],
          }).id;
        } else if (!document.activeElement?.closest('[data-builder-assistant]')) {
          announcer.polite(t('planWaits.title'));
        }
      },
    );
    watch(
      () => assistantShown() || !assistant.review(),
      (answered) => {
        if (answered) takeBackPlanNotice();
      },
    );
    onDestroy(takeBackPlanNotice);
    // Moving a section is no typing: work Django does not hold yet keeps the page from loading again by itself.
    usePageHold().holdWhile(() => autosave.overall() !== 'saved');
    // Leaving the page saves what waits for the autosave delay.
    useEventListener(window, 'pagehide', () => autosave.flush());
    useEventListener(document, 'visibilitychange', () => {
      if (document.visibilityState === 'hidden') autosave.flush();
    });
    // The staff token is never renewed: say so before it ends.
    const { start: warnBeforeExpiry } = useTimeoutFn(
      () => {
        toast.add({
          title: t('expiring.title'),
          description: t('expiring.description'),
          color: 'warning',
          icon: 'i-lucide-clock',
          duration: 0,
        });
      },
      () => Math.max(0, Date.parse(this.session().expiresAt) - Date.now() - BUILDER_SESSION_WARNING_MS),
      { immediate: false },
    );
    onMounted(warnBeforeExpiry);
    watch(
      () => autosave.overall(),
      (state) => {
        if (state === 'invalid') {
          toast.add({
            title: t('invalid.title'),
            description: t('invalid.description'),
            color: 'error',
            icon: 'i-lucide-circle-alert',
          });
        } else if (state === 'failed') {
          toast.add({
            title: t('failed.title'),
            description: t('failed.description'),
            color: 'error',
            icon: 'i-lucide-circle-alert',
          });
        }
      },
    );
    return {
      t,
      store,
      autosave,
      assistant,
      documentKey,
      openDocument,
      outlineOpen,
      settingsOpen,
      pane,
      paneTabs,
      previewPanelUi,
      step,
    };
  });
}
