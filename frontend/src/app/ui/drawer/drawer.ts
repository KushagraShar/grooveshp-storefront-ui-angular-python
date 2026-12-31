import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, contentChildren, input, output } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiButton } from '../button/button';
import { UiAttrs } from '../core/attrs';
import type { InputsOf } from '../core/component-inputs';
import { UiDynamic } from '../core/dynamic';
import type { ComponentProps } from '../core/dynamic';
import { useLocale } from '../core/locale';
import { contentAttrs } from '../core/overlay/content';
import type { OverlayContent } from '../core/overlay/content';
import { UiDialogContent, UiDialogOverlay, useDialog } from '../core/overlay/dialog';
import { UiDialogNames } from '../core/overlay/dialog-names';
import { closeButton } from '../core/overlay/dialog-panel';
import { UiPortal } from '../core/overlay/portal';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import { cx } from '../core/tv';
import type { ClassValue } from '../core/tv';
import theme from '../theme/drawer';
import { UiDrawerDrag } from './drawer-drag';

/**
 * A sheet that comes up from the bottom of the screen and can be pulled down and away. What stands between its tags is the
 * button that opens it.
 *
 * Slots: `content` (the whole sheet), or `header`, `title`, `description`, `actions`, `body` and `footer`.
 */
@Component({
  selector: 'ui-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [NgTemplateOutlet, UiAttrs, UiDialogContent, UiDialogNames, UiDialogOverlay, UiDrawerDrag, UiDynamic, UiPortal],
  host: { 'data-host': '', 'data-trigger-host': '' },
  templateUrl: './drawer.html',
  styleUrl: './drawer.css',
})
export class UiDrawer {
  private readonly config = useAppConfig();
  private readonly locale = useLocale();
  protected readonly UiButton = UiButton;

  readonly open = input<boolean>();
  readonly defaultOpen = input<boolean>();
  readonly openChange = output<boolean>();
  readonly title = input<string>();
  readonly description = input<string>();
  /** Handlers of the sheet (`onCloseAutoFocus`, `onEscapeKeyDown`...) and attributes for it. */
  readonly content = input<OverlayContent>();
  /** The bar at the top that says it can be pulled. */
  readonly handle = input(true, { transform: orDefault(true) });
  /** The closing button: whether it has one, or props of its own. */
  readonly close = input<boolean | ComponentProps>();
  /** Whether it can be pulled away, and whether Escape and a press outside close it. */
  readonly dismissible = input(true, { transform: orDefault(true) });
  readonly modal = input(true, { transform: orDefault(true) });
  /** Where it comes from. Every drawer of the shop comes from the bottom. */
  readonly direction = input<'bottom', 'bottom' | undefined>('bottom', { transform: orDefault<'bottom'>('bottom') });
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
    content: computed(() => ({
      ...this.content(),
      // The sheet itself has the focus, not the first field in it: that would bring the keyboard of a phone up.
      onOpenAutoFocus: (event: Event) => {
        this.content()?.onOpenAutoFocus?.(event);
        if (event.defaultPrevented) return;
        event.preventDefault();
        (event.target as HTMLElement).focus({ preventScroll: true });
      },
    })),
    triggerClasses: () => cx(this.rootClass()),
    closePrevent: this.closePrevent,
    afterLeave: this.afterLeave,
  });
  protected readonly attrs = computed(() => contentAttrs(this.content()));
  protected readonly styles = componentTheme('drawer', theme, () => ({ direction: this.direction() }));

  protected readonly hasTitle = computed(() => !!this.title() || !!this.slots()['title']);
  protected readonly hasDescription = computed(() => !!this.description() || !!this.slots()['description']);
  protected readonly closeProps = computed(() => closeButton(this.dialog, this.close(), {
    'icon': this.config.ui.icons['close'],
    'aria-label': this.locale.t('drawer.close'),
    'class': this.styles().close({ class: this.ui()?.['close'] }),
  }));
}

export type DrawerProps = InputsOf<UiDrawer>;
