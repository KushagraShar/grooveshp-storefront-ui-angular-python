import { Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { unrefElement, useMediaQuery } from '@core/browser';
import { useLocalePath } from '@core/i18n';
import { watch } from '@core/reactivity';
import { UiAvatar } from '@ui/avatar/avatar';
import { UiButton } from '@ui/button/button';
import { UiChip } from '@ui/chip/chip';
import { UiSlot } from '@ui/core/slot';
import { UiDropdownMenu } from '@ui/dropdown-menu/dropdown-menu';
import type { DropdownMenuItem } from '@ui/dropdown-menu/dropdown-menu';
import { UiKbd } from '@ui/kbd/kbd';
import { UiPopover } from '@ui/popover/popover';
import { UiSeparator } from '@ui/separator/separator';
import { UiTooltip } from '@ui/tooltip/tooltip';
import type { BuilderSessionInfo } from '@shared/schemas/builder-session';
import { builderDocumentPrivate } from '@shared/utils/builder-editor';
import { useBuilderEditorView } from '@app/composables/use-builder-editor-view';
import { useBuilderLabels } from '@app/composables/use-builder-labels';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { useBuilderAssistantStore } from '@app/stores/builder-assistant';
import { useBuilderEditorStore } from '@app/stores/builder-editor';
import { useTenantStore } from '@app/stores/tenant';
import { BuilderDocumentSwitcher } from './document-switcher';
import { BuilderHistory } from './history';
import { BuilderLocaleSwitcher } from './locale-switcher';
import { BuilderNewPage } from './new-page';
import { BuilderPublish } from './publish';
import { BuilderShareDialog } from './share-dialog';
import { MESSAGES } from './top-bar.i18n';
import { BuilderVersionHistory } from './version-history';

@Component({
  selector: 'app-builder-top-bar',
  imports: [
    BuilderDocumentSwitcher,
    BuilderHistory,
    BuilderLocaleSwitcher,
    BuilderNewPage,
    BuilderPublish,
    BuilderShareDialog,
    BuilderVersionHistory,
    UiAvatar,
    UiButton,
    UiChip,
    UiDropdownMenu,
    UiKbd,
    UiPopover,
    UiSeparator,
    UiSlot,
    UiTooltip,
  ],
  host: { 'data-host': '' },
  templateUrl: './top-bar.html',
})
export class BuilderTopBar {
  readonly session = input.required<BuilderSessionInfo>();

  readonly signOut = output<void>();
  readonly openOutline = output<void>();
  readonly openSettings = output<void>();

  protected readonly Boolean = Boolean;

  private readonly more = viewChild<unknown, ElementRef<HTMLElement>>('moreRef', { read: ElementRef });
  protected readonly i18n = useStoreI18n('components/Builder/TopBar', MESSAGES);
  protected readonly localePath = useLocalePath();
  protected readonly tenantStore = useTenantStore();
  protected readonly store = useBuilderEditorStore();
  protected readonly assistant = useBuilderAssistantStore();
  private readonly builderEditorView = useBuilderEditorView();
  private readonly builderLabels = useBuilderLabels();

  /**
   * Below Tailwind's `sm` the bar holds what changes the page and says how it
   * stands; the rest is behind one button. In rem, as `sm` is (`components/builder/editor.ts`).
   */
  protected readonly narrow = useMediaQuery('(width < 40rem)');

  protected readonly newPageOpen = signal(false);
  protected readonly shareOpen = signal(false);
  protected readonly historyOpen = signal(false);

  /** A page that is somebody's own is not one to send. */
  protected readonly shares = computed(
    () =>
      this.store.status() === 'ready' &&
      this.store.canEdit() &&
      !builderDocumentPrivate(this.builderEditorView.documentKey()),
  );

  private picked: (() => void) | undefined;

  /** The assistant's entry, which also says while a plan of its own waits for the person's answer. */
  protected readonly assistantName = computed(() =>
    this.assistant.review() ? this.i18n.t('assistantPlan') : this.i18n.t('assistant'),
  );

  /** What the bar has no room for on a phone. */
  private readonly tools = computed(() => [
    ...(this.store.canEdit()
      ? [
          this.entry(this.assistantName(), 'i-lucide-sparkles', () => this.assistant.show()),
          this.entry(this.builderLabels.windowLabel('newPage'), 'i-lucide-file-plus', () => {
            this.newPageOpen.set(true);
          }),
        ]
      : []),
    ...(this.shares()
      ? [
          this.entry(this.builderLabels.windowLabel('share'), 'i-lucide-share-2', () => {
            this.shareOpen.set(true);
          }),
        ]
      : []),
    ...(this.store.status() === 'ready'
      ? [
          this.entry(this.builderLabels.windowLabel('history'), 'i-lucide-history', () => {
            this.historyOpen.set(true);
          }),
        ]
      : []),
  ]);

  protected readonly menu = computed<DropdownMenuItem[][]>(() => [
    ...(this.narrow() && this.tools().length ? [this.tools()] : []),
    // The bar lets go of the name where it has no room for it, so the menu always says it.
    [
      {
        type: 'label' as const,
        label: `${this.session().staff.name}, ${this.i18n.t(`role.${this.session().staff.role}`)}`,
      },
    ],
    [{ label: this.i18n.t('signOut'), icon: 'i-lucide-log-out', onSelect: () => this.signOut.emit() }],
  ]);

  constructor() {
    // These two are about the page and stand only while there is one: opened over
    // the next page by themselves, they would show, and put back, what is not its.
    watch(
      () => this.store.status() === 'ready',
      (ready) => {
        if (ready) return;
        this.shareOpen.set(false);
        this.historyOpen.set(false);
      },
    );
  }

  protected readonly onMenuClosed = (event: Event): void => {
    if (!this.picked) return;
    event.preventDefault();
    unrefElement(this.more)?.focus();
    this.picked();
    this.picked = undefined;
  };

  private entry(label: string, icon: string, open: () => void): DropdownMenuItem {
    return {
      label,
      icon,
      onSelect: () => {
        this.picked = open;
      },
    };
  }
}
