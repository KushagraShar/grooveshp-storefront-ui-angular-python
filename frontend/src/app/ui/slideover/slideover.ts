import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, output } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { InputsOf } from '../core/component-inputs';
import type { ComponentProps } from '../core/dynamic';
import { useLocale } from '../core/locale';
import { contentAttrs } from '../core/overlay/content';
import type { OverlayContent } from '../core/overlay/content';
import { UiDialogOverlay, useDialog } from '../core/overlay/dialog';
import { UiDialogPanel } from '../core/overlay/dialog-panel';
import { UiPortal } from '../core/overlay/portal';
import type { Side } from '../core/overlay/popper';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import { cx } from '../core/tv';
import type { ClassValue } from '../core/tv';
import theme from '../theme/slideover';

/**
 * A panel that slides in from a side of the screen. What stands between its tags is the button that opens it.
 *
 * Slots: `content` (the whole panel), or `header`, `title`, `description`, `actions`, `body` and `footer`. `content`,
 * `header`, `body` and `footer` get `close`, a function that closes it.
 */
@Component({
  selector: 'ui-slideover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiDialogOverlay, UiDialogPanel, UiPortal],
  host: { 'data-host': '', 'data-trigger-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <ng-content />
    <ng-container [ngTemplateOutlet]="slots()['default']" />
    @if (dialog.isMounted()) {
      <ng-template uiPortal>
        @if (dialog.modal() && (dialog.keepsMounted() || dialog.overlay.present())) {
          <div data-slot="overlay" [uiDialogOverlay]="dialog" [class]="styles().overlay({ class: ui()?.['overlay'] })"></div>
        }
        @if (dialog.keepsMounted() || dialog.panel.present()) {
          <div
            data-slot="content"
            [attr.data-side]="side()"
            [uiDialogPanel]="dialog"
            [class]="styles().content({ class: [!dialog.trigger() && rootClass(), ui()?.['content']] })"
            [uiAttrs]="attrs()"
            [title]="title()"
            [description]="description()"
            [close]="close()"
            [closeLabel]="locale.t('slideover.close')"
            [keepsBody]="true"
            [slots]="slots()"
            [styles]="styles()"
            [ui]="ui()"
          ></div>
        }
      </ng-template>
    }
  `,
})
export class UiSlideover {
  protected readonly locale = useLocale();

  readonly open = input<boolean>();
  readonly defaultOpen = input<boolean>();
  readonly openChange = output<boolean>();
  readonly title = input<string>();
  readonly description = input<string>();
  /** Handlers of the panel (`onCloseAutoFocus`, `onEscapeKeyDown`...) and attributes for it. */
  readonly content = input<OverlayContent>();
  readonly side = input<Side, Side | undefined>('right', { transform: orDefault<Side>('right') });
  /** Keeps it off the edges of the screen. */
  readonly inset = input(false, { transform: orDefault(false) });
  readonly transition = input(true, { transform: orDefault(true) });
  /** The closing button: `false` for none, or props of its own. */
  readonly close = input<boolean | ComponentProps, boolean | ComponentProps | undefined>(true, { transform: orDefault<boolean | ComponentProps>(true) });
  /** Whether Escape and a press outside close it. */
  readonly dismissible = input(true, { transform: orDefault(true) });
  readonly modal = input(true, { transform: orDefault(true) });
  /** `false` keeps the panel in the page, hidden, while it is closed. */
  readonly unmountOnHide = input(true, { transform: orDefault(true) });
  readonly rootClass = input<ClassValue>();
  readonly ui = input<UiOverrides>();
  /** Escape or a press outside was refused. */
  readonly closePrevent = output<void>();
  /** It has left the page, its animation over. */
  readonly afterLeave = output<void>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly dialog = useDialog({
    open: this.open,
    defaultOpen: this.defaultOpen,
    openChange: this.openChange,
    modal: this.modal,
    dismissible: this.dismissible,
    keepsMounted: () => !this.unmountOnHide(),
    content: this.content,
    triggerClasses: () => cx(this.rootClass()),
    closePrevent: this.closePrevent,
    afterLeave: this.afterLeave,
  });
  protected readonly attrs = computed(() => contentAttrs(this.content()));
  protected readonly styles = componentTheme('slideover', theme, () => ({ transition: this.transition(), side: this.side(), inset: this.inset() }));
}

export type SlideoverProps = InputsOf<UiSlideover>;
