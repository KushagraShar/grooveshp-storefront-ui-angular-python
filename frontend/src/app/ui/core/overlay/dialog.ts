import { Directive, ElementRef, afterRenderEffect, computed, inject, input, untracked } from '@angular/core';
import type { OutputEmitterRef, Signal } from '@angular/core';
import { ignoreRemovedTargets, isRightClick } from './content';
import type { OverlayContent } from './content';
import { controlled } from './controlled';
import type { Controlled } from './controlled';
import { runAll, uniqueId } from './dom';
import { openFocusScope } from './focus-scope';
import type { FocusHandlers } from './focus-scope';
import { hideOthers } from './hide-others';
import { openLayer } from './layers';
import type { LayerHandlers } from './layers';
import { claimOverlay } from './overlay-handle';
import { giveFocusBack, openBesidePage } from './page-panel';
import { usePresence } from './presence';
import type { Presence } from './presence';
import { lockScroll } from './scroll-lock';
import { bindTrigger, projectedTrigger } from './trigger';

export interface DialogOptions {
  open: Signal<boolean | undefined>;
  defaultOpen: Signal<boolean | undefined>;
  openChange: OutputEmitterRef<boolean>;
  /** Whether it takes the whole page: overlay, focus kept inside, no scrolling behind it. */
  modal: () => boolean;
  dismissible: () => boolean;
  /** Stays in the page, hidden, while it is closed. */
  keepsMounted?: () => boolean;
  content: () => OverlayContent | undefined;
  /** Classes for the trigger. */
  triggerClasses: () => string;
  /** Escape or a press outside was refused, for it is not dismissible. */
  closePrevent: OutputEmitterRef<void>;
  afterLeave: OutputEmitterRef<void>;
}

/** What a modal, a slideover and a drawer share: opening, closing, and what their two elements need to know. */
export interface Dialog {
  readonly isOpen: Controlled<boolean>;
  readonly close: () => void;
  readonly modal: () => boolean;
  /** Whether a trigger was put between the component's tags. */
  readonly trigger: Signal<HTMLElement | undefined>;
  readonly overlay: Presence;
  readonly panel: Presence;
  /** Whether either element is in the page. */
  readonly isMounted: Signal<boolean>;
  readonly keepsMounted: () => boolean;
  readonly ids: { readonly content: string; readonly title: string; readonly description: string };
  readonly handlers: () => LayerHandlers & FocusHandlers;
}

/** Sets up a dialog component. Call it in a field initializer; the component's host carries `data-trigger-host`. */
export function useDialog(options: DialogOptions): Dialog {
  const opened = claimOverlay();
  const isOpen = opened?.isOpen ?? controlled(options.open, options.openChange, () => options.defaultOpen() ?? false);
  const overlay = usePresence(isOpen);
  const panel = usePresence(isOpen, () => {
    options.afterLeave.emit();
    opened?.left();
  });
  const keepsMounted = options.keepsMounted ?? (() => false);
  const ids = { content: uniqueId('dialog-content'), title: uniqueId('dialog-title'), description: uniqueId('dialog-description') };

  const trigger = projectedTrigger();
  bindTrigger(trigger, {
    attrs: () => ({
      'aria-haspopup': 'dialog',
      'aria-expanded': isOpen(),
      'aria-controls': isOpen() ? ids.content : undefined,
      'data-state': isOpen() ? 'open' : 'closed',
    }),
    listeners: { click: () => isOpen.set(!isOpen()) },
    classes: options.triggerClasses,
  });

  const refuse = (event: Event) => {
    event.preventDefault();
    options.closePrevent.emit();
  };
  const handlers = (): LayerHandlers & FocusHandlers => {
    const content = options.content() ?? {};
    if (!options.dismissible()) return { ...content, onInteractOutside: refuse, onEscapeKeyDown: refuse };
    return {
      ...content,
      onPointerDownOutside: (event) => {
        content.onPointerDownOutside?.(event);
        ignoreRemovedTargets(event);
      },
    };
  };

  return {
    isOpen,
    close: () => isOpen.set(false),
    modal: options.modal,
    trigger,
    overlay,
    panel,
    isMounted: computed(() => keepsMounted() || overlay.present() || panel.present()),
    keepsMounted,
    ids,
    handlers,
  };
}

/** The dark layer behind a modal dialog. While it is in the page, the page does not scroll. */
@Directive({
  selector: '[uiDialogOverlay]',
  host: {
    '[attr.data-state]': "dialog().isOpen() ? 'open' : 'closed'",
    '[style.display]': "dialog().overlay.present() ? null : 'none'",
    'style': 'pointer-events: auto',
    '(pointerdown)': 'keepFocus($event)',
  },
})
export class UiDialogOverlay {
  readonly dialog = input.required<Dialog>({ alias: 'uiDialogOverlay' });

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect((onCleanup) => {
      if (this.dialog().overlay.present()) onCleanup(lockScroll());
    });
    afterRenderEffect(() => this.dialog().overlay.element.set(element));
  }

  /** A press on it does not take the focus out of the dialog. */
  protected keepFocus(event: PointerEvent): void {
    if (event.button === 0 && event.target === event.currentTarget) event.preventDefault();
  }
}

/** The dialog itself: its role and names, its layer, and the focus that moves into it and back. */
@Directive({
  selector: '[uiDialogContent]',
  host: {
    'role': 'dialog',
    'tabindex': '-1',
    '[id]': 'dialog().ids.content',
    '[attr.aria-labelledby]': 'dialog().ids.title',
    '[attr.aria-describedby]': 'dialog().ids.description',
    '[attr.data-state]': "dialog().isOpen() ? 'open' : 'closed'",
    '[style.display]': "dialog().panel.present() ? null : 'none'",
  },
})
export class UiDialogContent {
  readonly dialog = input.required<Dialog>({ alias: 'uiDialogContent' });

  constructor() {
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => this.dialog().panel.element.set(element));
    afterRenderEffect((onCleanup) => {
      const dialog = this.dialog();
      const modal = dialog.modal();
      if (!dialog.panel.present()) return;
      onCleanup(untracked(() => (modal ? openModal(element, dialog) : openBesidePage(element, { ...dialog, opener: openerOf(dialog) }))));
    });
  }
}

/** What had the focus as the dialog opened gets it back: the button that opened it, whether it is the trigger or not. */
function openerOf(dialog: Dialog): HTMLElement | undefined {
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : dialog.trigger();
}

function openModal(element: HTMLElement, dialog: Dialog): () => void {
  const opener = openerOf(dialog);
  const { handlers, isOpen, close } = dialog;
  const steps = [
    openLayer(element, {
      modal: true,
      dismiss: close,
      handlers: () => {
        const own = handlers();
        return {
          ...own,
          onPointerDownOutside: (event) => {
            own.onPointerDownOutside?.(event);
            if (isRightClick(event.detail.originalEvent)) event.preventDefault();
          },
          // The focus trap brings it back.
          onFocusOutside: event => event.preventDefault(),
        };
      },
    }),
    openFocusScope(element, {
      loop: true,
      trapped: isOpen,
      handlers: () => ({ ...handlers(), onCloseAutoFocus: event => giveFocusBack(event, handlers(), opener) }),
    }),
    hideOthers(element),
  ];
  return () => runAll(steps.toReversed());
}
