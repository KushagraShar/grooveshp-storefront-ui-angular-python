import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, contentChildren, input, output, untracked, viewChild } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useRouter } from '@core/routing/router';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import { UiAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { ItemList, UiListItem } from '../core/item-list';
import { itemTemplate } from '../core/item-template';
import type { ItemPart } from '../core/item-template';
import { contentAttrs, contentPlacement, isRightClick } from '../core/overlay/content';
import type { FloatingContent } from '../core/overlay/content';
import { controlled } from '../core/overlay/controlled';
import { askHandler, uniqueId } from '../core/overlay/dom';
import { openBesidePage, openOverPage } from '../core/overlay/page-panel';
import { UiPopper, UiPopperArrow } from '../core/overlay/popper';
import { UiPortal } from '../core/overlay/portal';
import { UiPresence, usePresence } from '../core/overlay/presence';
import { bindTrigger, identifyTrigger, projectedTrigger } from '../core/overlay/trigger';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import { cx } from '../core/tv';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import { isLinkActive, linkItemAttrs, linkTarget } from '../link/link-item';
import type { LinkItem } from '../link/link-item';
import { LinkTo } from '../link/link-to';
import theme from '../theme/dropdown-menu';

/** A line of a menu: a link when it has `to`, else a button; or a box to tick, the title of its group, a line between two. */
export interface DropdownMenuItem extends LinkItem {
  type?: 'label' | 'separator' | 'link' | 'checkbox';
  label?: string;
  description?: string;
  icon?: string;
  avatar?: AvatarOptions;
  color?: string;
  /** Draws the item by the slots `<slot>`, `<slot>-leading`, `<slot>-label`, `<slot>-description` and `<slot>-trailing`. */
  slot?: string;
  /** Whether a `checkbox` is ticked. */
  checked?: boolean;
  onUpdateChecked?: (checked: boolean) => void;
  /** `preventDefault()` keeps the menu open. */
  onSelect?: (event: Event) => void;
  class?: ClassValue;
  ui?: UiOverrides;
}

/** A menu that opens under a button, which stands between its tags. */
@Component({
  selector: 'ui-dropdown-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiDynamic, UiIcon, UiListItem, UiPopper, UiPopperArrow, UiPortal, UiPresence],
  host: { 'data-host': '', 'data-trigger-host': '' },
  templateUrl: './dropdown-menu.html',
})
export class UiDropdownMenu {
  private readonly router = useRouter();
  protected readonly icons = useAppConfig().ui.icons;
  protected readonly Avatar = UiAvatar;

  readonly items = input<readonly DropdownMenuItem[] | readonly (readonly DropdownMenuItem[])[]>();
  readonly size = input<string>();
  readonly open = input<boolean>();
  readonly defaultOpen = input<boolean>();
  readonly openChange = output<boolean>();
  /** Whether the page behind stands still while the menu is open. */
  readonly modal = input(true, { transform: orDefault(true) });
  /** Where the menu stands, handlers of it (`onCloseAutoFocus`...) and attributes for it. */
  readonly content = input<FloatingContent>();
  readonly arrow = input<boolean>();
  readonly rootClass = input<ClassValue>();
  readonly ui = input<UiOverrides>();

  /** Its button too, by the name `default`, where code draws it (`UiDynamic`) and there are no tags to put it between. */
  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly isOpen = controlled(this.open, this.openChange, () => this.defaultOpen() ?? false);
  protected readonly presence = usePresence(this.isOpen);
  protected readonly contentId = uniqueId('dropdown-menu-content');
  protected readonly trigger = projectedTrigger();
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  protected readonly list = new ItemList({ container: () => this.panel()?.nativeElement });
  /** A menu opened by a key has its first item highlighted. */
  private openedByKey = false;

  protected readonly placement = computed(() => contentPlacement(this.content(), { side: 'bottom', sideOffset: 8, collisionPadding: 8 }));
  protected readonly attrs = computed(() => contentAttrs(this.content()));
  protected readonly styles = componentTheme('dropdownMenu', theme, () => ({ size: this.size() }));
  protected readonly groups = computed(() => {
    const items = this.items() ?? [];
    return (Array.isArray(items[0]) ? items : items.length ? [items] : []) as readonly (readonly DropdownMenuItem[])[];
  });

  constructor() {
    identifyTrigger(this.trigger, 'dropdown-menu-trigger');
    bindTrigger(this.trigger, {
      attrs: () => ({
        'aria-haspopup': 'menu',
        'aria-expanded': this.isOpen(),
        'aria-controls': this.isOpen() ? this.contentId : undefined,
        'data-state': this.isOpen() ? 'open' : 'closed',
      }),
      listeners: {
        click: event => this.onTriggerClick(event),
        keydown: event => this.onTriggerKey(event),
      },
      classes: () => cx(this.rootClass()),
    });
    afterRenderEffect((onCleanup) => {
      const element = this.panel()?.nativeElement;
      if (element) onCleanup(untracked(() => this.openPanel(element)));
    });
  }

  private onTriggerClick(event: MouseEvent): void {
    if (event.defaultPrevented || event.ctrlKey) return;
    this.openedByKey = false;
    this.isOpen.set(!this.isOpen());
  }

  private onTriggerKey(event: KeyboardEvent): void {
    if (event.defaultPrevented || !['Enter', ' ', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    this.openedByKey = true;
    this.isOpen.set(event.key === 'ArrowDown' || !this.isOpen());
  }

  private openPanel(element: HTMLElement): () => void {
    let leftByRightClick = false;
    const own = () => this.content() ?? {};
    const open = this.modal() ? openOverPage : openBesidePage;
    return open(element, {
      close: () => this.isOpen.set(false),
      opener: this.trigger(),
      handlers: () => ({
        ...own(),
        onPointerDownOutside: (event) => {
          own().onPointerDownOutside?.(event);
          leftByRightClick = isRightClick(event.detail.originalEvent);
        },
        onOpenAutoFocus: (event) => {
          own().onOpenAutoFocus?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          element.focus({ preventScroll: true });
          if (this.openedByKey) this.list.move('first');
        },
        onCloseAutoFocus: (event) => {
          this.list.reset();
          own().onCloseAutoFocus?.(event);
          // The browser's own menu is where the visitor went.
          if (leftByRightClick) event.preventDefault();
        },
      }),
    });
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.key === 'Tab' && this.modal()) event.preventDefault();
    this.list.answerListKey(event);
  }

  protected choose(item: DropdownMenuItem, element: EventTarget | null): void {
    if (item.disabled || !element) return;
    const stays = askHandler(element, 'menu.itemSelect', undefined, item.onSelect);
    if (item.type === 'checkbox') item.onUpdateChecked?.(!item.checked);
    if (!stays) this.isOpen.set(false);
  }

  protected isTitled(group: readonly DropdownMenuItem[]): boolean {
    return group.some(({ type }) => type === 'label');
  }

  protected itemSlot(item: DropdownMenuItem, part?: ItemPart) {
    return itemTemplate(this.slots(), part, item.slot);
  }

  protected isActive(item: DropdownMenuItem): boolean {
    return isLinkActive(this.router, item);
  }

  protected target(item: DropdownMenuItem) {
    return linkTarget(this.router, item);
  }

  protected readonly itemAttrs = linkItemAttrs;
}
