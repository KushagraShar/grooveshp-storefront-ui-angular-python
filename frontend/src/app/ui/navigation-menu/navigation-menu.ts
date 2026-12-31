import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, contentChildren, input, linkedSignal, output, signal, untracked, viewChild,
} from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useRouter } from '@core/routing/router';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import { UiBadge } from '../badge/badge';
import type { BadgeOptions } from '../badge/badge';
import { UiChip } from '../chip/chip';
import { focusIntent, focusTarget } from '../core/arrow-navigation';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { itemTemplate } from '../core/item-template';
import type { ItemPart } from '../core/item-template';
import { useLocale } from '../core/locale';
import { controlled } from '../core/overlay/controlled';
import { askHandler, runAll, uniqueId } from '../core/overlay/dom';
import { tabbableCandidates } from '../core/overlay/focus-scope';
import { openLayer } from '../core/overlay/layers';
import type { LayerHandlers } from '../core/overlay/layers';
import { UiPresence, usePresence } from '../core/overlay/presence';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiVisuallyHidden } from '../core/visually-hidden';
import { UiIcon } from '../icon/icon';
import { isLinkActive, linkItemAttrs, linkTarget } from '../link/link-item';
import type { LinkItem } from '../link/link-item';
import { LinkTo } from '../link/link-to';
import theme from '../theme/navigation-menu';
import { PanelFocus } from './panel-focus';

/** A link of the menu; or, in a horizontal one, a button that opens a panel, when it has `children` or a panel of its own. */
export interface NavigationMenuItem extends LinkItem {
  label?: string;
  icon?: string;
  avatar?: AvatarOptions;
  /** A mark on the corner of the icon. */
  chip?: { text?: string | number; color?: string; size?: string; inset?: boolean };
  /** What stands at the end of the link: a count, or how to draw one. */
  badge?: string | number | BadgeOptions;
  /** What `modelValue` is while its panel is open. */
  value?: string;
  /** Names the slot that draws its panel: `<slot>-content`. */
  slot?: string;
  children?: readonly NavigationMenuChild[];
  /** `preventDefault()` keeps an open panel open. The press itself is in `detail.originalEvent`. */
  onSelect?: (event: CustomEvent<{ originalEvent: MouseEvent }>) => void;
  class?: ClassValue;
  ui?: UiOverrides;
}

export interface NavigationMenuChild extends LinkItem {
  label?: string;
  description?: string;
  class?: ClassValue;
}

/** An item with what the menu knows of it. */
interface Entry {
  item: NavigationMenuItem;
  value: string;
  hasPanel: boolean;
  badge: BadgeOptions | undefined;
  triggerId: string;
  panelId: string;
}

const badgeOf = ({ badge }: NavigationMenuItem): BadgeOptions | undefined =>
  typeof badge === 'object' ? badge : badge || badge === 0 ? { label: badge } : undefined;

const TOP_LINK = '[data-menu-item] > [data-slot="link"]';

/**
 * The links of a section of the site, in a row or a column. In a row an item may open a panel under the menu, by a press or
 * a key; the pages that want the mouse to open it too set `modelValue`.
 */
@Component({
  selector: 'ui-navigation-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiChip, UiDynamic, UiIcon, UiPresence, UiVisuallyHidden],
  host: { 'data-host': '' },
  templateUrl: './navigation-menu.html',
})
export class UiNavigationMenu {
  private readonly router = useRouter();
  private readonly dir = useLocale().dir;
  protected readonly icons = useAppConfig().ui.icons;
  protected readonly Avatar = UiAvatar;
  protected readonly Badge = UiBadge;

  readonly items = input<readonly NavigationMenuItem[]>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });
  readonly color = input<string>();
  readonly variant = input<string>();
  /** Draws a line at the active link. */
  readonly highlight = input<boolean>();
  readonly highlightColor = input<string>();
  /** The `value` of the item whose panel is open, empty for none. */
  readonly modelValue = input<string>();
  readonly modelValueChange = output<string>();
  /** Handlers of the open panel. */
  readonly content = input<LayerHandlers>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  /** Follows the button of the open panel in the page: Tab goes from there into the panel. */
  private readonly gate = viewChild<ElementRef<HTMLElement>>('gate');

  private readonly baseId = uniqueId('navigation-menu');
  private readonly openValue = controlled<string>(this.modelValue, this.modelValueChange, () => '');
  protected readonly isHorizontal = computed(() => this.orientation() === 'horizontal');
  protected readonly entries = computed(() => (this.items() ?? []).map((item, index): Entry => ({
    item,
    value: item.value ?? `item-${index}`,
    hasPanel: this.isHorizontal() && (!!item.children?.length || !!this.itemSlot(item, 'content')),
    badge: badgeOf(item),
    triggerId: `${this.baseId}-trigger-${index}`,
    panelId: `${this.baseId}-content-${index}`,
  })));
  protected readonly opened = computed(() => this.entries().find(({ hasPanel, value }) => hasPanel && value === this.openValue()));
  protected readonly presence = usePresence(computed(() => !!this.opened()));
  /** The panel that is drawn: the open one, and while the box around it fades out the one that was. */
  protected readonly drawn = linkedSignal<Entry | undefined, Entry | undefined>({
    source: this.opened,
    computation: (opened, before) => opened ?? before?.value,
  });
  protected readonly height = signal<number | undefined>(undefined);
  private readonly panelFocus = new PanelFocus();

  protected readonly styles = componentTheme('navigationMenu', theme, () => ({
    orientation: this.orientation(),
    contentOrientation: this.isHorizontal() ? 'horizontal' : undefined,
    collapsed: false,
    color: this.color(),
    variant: this.variant(),
    highlight: !!this.highlight(),
    highlightColor: this.highlightColor() ?? this.color(),
  }));

  constructor() {
    afterRenderEffect((onCleanup) => {
      const panel = this.panel()?.nativeElement;
      if (panel && this.opened()) onCleanup(untracked(() => this.openPanel(panel)));
    });
  }

  private openPanel(panel: HTMLElement): () => void {
    const own = () => this.content() ?? {};
    // The box around the panels takes the height of the open one.
    const observer = new ResizeObserver(() => this.height.set(panel.offsetHeight));
    observer.observe(panel);
    const closeLayer = openLayer(panel, {
      dismiss: () => this.close(),
      handlers: () => ({
        ...own(),
        onEscapeKeyDown: (event) => {
          own().onEscapeKeyDown?.(event);
          if (!event.defaultPrevented) this.trigger()?.focus();
        },
        onPointerDownOutside: (event) => {
          own().onPointerDownOutside?.(event);
          // A press on an item is answered by the item.
          const target = event.target as Element;
          if (target.closest(TOP_LINK) || this.viewport()?.nativeElement.contains(target)) event.preventDefault();
        },
        onFocusOutside: (event) => {
          own().onFocusOutside?.(event);
          const target = event.target as Element;
          if (target.hasAttribute('data-navigation-menu-trigger')) event.preventDefault();
          if (event.defaultPrevented) return;
          this.panelFocus.leave(panel);
          if (this.root().nativeElement.contains(target)) event.preventDefault();
        },
      }),
    });
    return () => runAll([() => observer.disconnect(), closeLayer]);
  }

  private close(): void {
    if (this.panel()?.nativeElement.contains(document.activeElement)) this.trigger()?.focus();
    if (this.opened()) this.openValue.set('');
    // The caller may have opened one that is not drawn yet.
    else this.modelValueChange.emit('');
  }

  /** The button of the open panel. */
  private trigger(): HTMLElement | null {
    const id = this.opened()?.triggerId;
    return id ? this.root().nativeElement.querySelector<HTMLElement>(`#${id}`) : null;
  }

  protected toggle({ value }: Entry, event: Event): void {
    if (!event.defaultPrevented) this.openValue.set(this.openValue() === value ? '' : value);
  }

  /** A press on a link closes what is open. */
  protected follow(item: LinkItem, event: MouseEvent): void {
    const { onSelect } = item as NavigationMenuItem;
    const stays = askHandler(event.currentTarget!, 'navigationMenu.linkSelect', { originalEvent: event }, onSelect);
    if (!stays && !event.metaKey) this.close();
  }

  /** The keys on an item of a row: the arrows go along it, and down into its panel. */
  protected onItemKey(entry: Entry, event: KeyboardEvent): void {
    if (!this.isHorizontal()) return;
    const isOpen = entry === this.opened();
    const panel = this.panel()?.nativeElement;
    if (event.key === ' ') {
      event.preventDefault();
      if (isOpen) {
        this.trigger()?.focus();
        this.close();
      }
      else (event.target as HTMLElement).click();
    }
    else if (event.key === 'ArrowDown' && isOpen && panel) {
      event.preventDefault();
      this.panelFocus.enter(panel);
    }
    else this.moveFocus(event, [...this.root().nativeElement.querySelectorAll<HTMLElement>(TOP_LINK)]);
  }

  protected onPanelKey(event: KeyboardEvent): void {
    const panel = event.currentTarget as HTMLElement;
    const stops = tabbableCandidates(panel);
    if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      // Out of the panel the browser goes on from its button.
      if (document.activeElement === stops.at(event.shiftKey ? 0 : -1)) this.gate()?.nativeElement.focus();
    }
    else if (!(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) this.moveFocus(event, stops);
  }

  private moveFocus(event: KeyboardEvent, stops: readonly HTMLElement[]): void {
    const current = document.activeElement as HTMLElement;
    const intent = event.key.startsWith('Page') ? undefined : focusIntent(event.key, undefined, this.dir());
    if (!intent || !stops.includes(current)) return;
    event.preventDefault();
    focusTarget(stops, current, intent, false)?.focus();
  }

  /** Tab came past the button of the open panel, or back to it from the item that follows. */
  protected onGate({ relatedTarget }: FocusEvent): void {
    const panel = this.panel()?.nativeElement;
    if (!panel || panel.contains(relatedTarget as Node | null)) return;
    this.panelFocus.enter(panel, relatedTarget === this.trigger() ? 'start' : 'end');
  }

  protected itemSlot(item: NavigationMenuItem, part: ItemPart) {
    return itemTemplate(this.slots(), part, item.slot);
  }

  protected isActive(item: LinkItem): boolean {
    return isLinkActive(this.router, item);
  }

  protected target(item: LinkItem) {
    return linkTarget(this.router, item);
  }

  /** An item may say itself what `aria-current` its link has. */
  protected linkAttrs(item: LinkItem, active: boolean): RootAttrs {
    return { 'aria-current': active ? 'page' : undefined, ...linkItemAttrs(item) };
  }

  protected readonly triggerAttrs = linkItemAttrs;
}
