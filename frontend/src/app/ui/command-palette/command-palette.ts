import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, TemplateRef, afterRenderEffect, computed, contentChildren, input, model, output, signal, untracked, viewChild,
} from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { useRouter } from '@core/routing/router';
import { isEqual } from 'ohash/utils';
import { UiButton } from '../button/button';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { ItemList, UiListItem } from '../core/item-list';
import { itemTemplate } from '../core/item-template';
import type { ItemPart } from '../core/item-template';
import { useLocale } from '../core/locale';
import { askHandler, uniqueId } from '../core/overlay/dom';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import { UiInput } from '../input/input';
import type { InputProps } from '../input/input';
import { isLinkActive, linkItemAttrs, linkTarget } from '../link/link-item';
import type { LinkItem } from '../link/link-item';
import { LinkTo } from '../link/link-to';
import theme from '../theme/command-palette';

/** A row of the palette: a link when it has `to`, else a button. The slots get whatever else it holds. */
export interface CommandPaletteItem extends LinkItem {
  label?: string;
  description?: string;
  icon?: string;
  /** Draws the row by the slots `<slot>`, `<slot>-leading`, `<slot>-label`, `<slot>-description` and `<slot>-trailing`. */
  slot?: string;
  /** `preventDefault()` keeps it from being ticked. */
  onSelect?: (event: Event) => void;
  class?: ClassValue;
  ui?: UiOverrides;
}

export interface CommandPaletteGroup<Item extends CommandPaletteItem = CommandPaletteItem> {
  id: string;
  label?: string;
  /** The slot of every row that has none of its own. */
  slot?: string;
  items?: readonly Item[];
}

const withoutHandler = ({ onSelect: _, ...said }: CommandPaletteItem) => said;

/**
 * A search field over groups of rows, one of which is highlighted and chosen by Enter while the field keeps the focus.
 *
 * It shows the groups as they are given: finding what answers {@link searchTerm} is left to the caller.
 */
@Component({
  selector: 'ui-command-palette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiButton, UiDynamic, UiIcon, UiListItem],
  host: { 'data-host': '' },
  templateUrl: './command-palette.html',
})
export class UiCommandPalette {
  private readonly router = useRouter();
  protected readonly t = useLocale().t;
  protected readonly icons = useAppConfig().ui.icons;
  protected readonly Input = UiInput;

  readonly size = input<string>();
  readonly placeholder = input<string>();
  readonly autofocus = input(true, { transform: orDefault(true) });
  readonly loading = input<boolean>();
  /** A button at the end of the field that asks to close what the palette is in (`openChange`). */
  readonly close = input<boolean>();
  /** Props of the search field. */
  readonly input = input<InputProps & RootAttrs>();
  readonly groups = input<readonly CommandPaletteGroup[]>();
  /** The most rows of a group. */
  readonly resultLimit = input(12, { transform: orDefault(12) });
  readonly searchTerm = model('');
  readonly openChange = output<boolean>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  private readonly closeButton = viewChild.required<TemplateRef<unknown>>('closeButton');
  protected readonly list = new ItemList({ container: () => this.root().nativeElement, movesFocus: () => false, keepsHighlight: true });
  protected readonly baseId = uniqueId('command-palette');
  private readonly chosen = signal<CommandPaletteItem | undefined>(undefined);

  protected readonly styles = componentTheme('commandPalette', theme, () => ({ size: this.size(), virtualize: false }));
  protected readonly shown = computed(() => (this.groups() ?? [])
    .map(group => ({ ...group, items: (group.items ?? []).slice(0, this.resultLimit()) }))
    .filter(({ items }) => items.length));
  protected readonly inputSlots = computed(() => this.close() ? { trailing: this.closeButton() } : undefined);
  protected readonly inputProps = computed(() => ({
    'variant': 'none',
    'size': this.size(),
    'placeholder': this.placeholder() ?? this.t('commandPalette.placeholder'),
    'autofocus': this.autofocus(),
    'loading': this.loading(),
    'icon': this.icons['search'],
    ...this.input(),
    'data-slot': 'input',
    'class': this.styles().input({ class: this.ui()?.['input'] }),
    'aria-activedescendant': this.list.highlighted()?.id,
    'onKeydown': (event: KeyboardEvent) => this.list.answerKey(event),
    'modelValue': this.searchTerm(),
    'onUpdate:modelValue': (term: string) => this.searchTerm.set(term),
  }));
  protected readonly emptyText = computed(() => {
    const searchTerm = this.searchTerm();
    return searchTerm ? this.t('commandPalette.noMatch', { searchTerm }) : this.t('commandPalette.noData');
  });

  constructor() {
    this.keepHighlight();
  }

  /** New rows, or a new search: the first row is what Enter chooses. */
  private keepHighlight(): void {
    afterRenderEffect(() => {
      this.shown();
      this.searchTerm();
      untracked(() => {
        const items = this.list.items();
        const isUsed = this.root().nativeElement.contains(document.activeElement);
        const ticked = isUsed ? undefined : items.find(({ dataset }) => dataset['state'] === 'checked');
        if (items.length) this.list.highlight(ticked ?? items[0], { scroll: isUsed });
        else this.list.reset();
      });
    });
  }

  protected onFocusOut({ relatedTarget }: FocusEvent): void {
    if (relatedTarget && !this.root().nativeElement.contains(relatedTarget as Node)) this.list.clear();
  }

  protected choose(item: CommandPaletteItem, element: EventTarget | null): void {
    if (item.disabled || !element || askHandler(element, 'listbox.select', undefined, item.onSelect)) return;
    this.chosen.set(this.isChosen(item) ? undefined : item);
  }

  protected isChosen(item: CommandPaletteItem): boolean {
    const chosen = this.chosen();
    return !!chosen && isEqual(withoutHandler(chosen), withoutHandler(item));
  }

  protected itemSlot(item: CommandPaletteItem, group: CommandPaletteGroup, part?: ItemPart) {
    return itemTemplate(this.slots(), part, item.slot || group.slot);
  }

  protected isActive(item: CommandPaletteItem): boolean {
    return isLinkActive(this.router, item);
  }

  protected target(item: CommandPaletteItem) {
    return linkTarget(this.router, item);
  }

  protected readonly itemAttrs = linkItemAttrs;
}
