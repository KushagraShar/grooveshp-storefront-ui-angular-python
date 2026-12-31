import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, input, model, signal, untracked, viewChild,
} from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { nextRender, onDestroy, onMounted } from '@core/lifecycle';
import { UiButton } from '../button/button';
import { UiAttrs } from '../core/attrs';
import type { InputsOf } from '../core/component-inputs';
import { UiDynamic } from '../core/dynamic';
import { outsideFieldGroup } from '../core/field-group';
import { filterGroups } from '../core/filter-items';
import { hiddenFormField } from '../core/form-field';
import { UiHiddenInput } from '../core/hidden-input';
import { ItemList, UiListItem } from '../core/item-list';
import { useLocale } from '../core/locale';
import { UiOptionContent } from '../core/option-content';
import { contentPlacement } from '../core/overlay/content';
import { askHandler, runAll } from '../core/overlay/dom';
import { addFocusGuards, focusElement, openFocusScope, tabbableCandidates } from '../core/overlay/focus-scope';
import { hideOthers } from '../core/overlay/hide-others';
import { openLayer } from '../core/overlay/layers';
import { giveFocusBack } from '../core/overlay/page-panel';
import { UiPopper } from '../core/overlay/popper';
import { UiPortal } from '../core/overlay/portal';
import { UiPresence, usePresence } from '../core/overlay/presence';
import { UiSelectControl } from '../core/select-control';
import { isChoice } from '../core/select-items';
import type { CompareBy, DrawnItem } from '../core/select-items';
import { componentTheme, orDefault } from '../core/theme';
import { UiIcon } from '../icon/icon';
import { UiInput } from '../input/input';
import type { InputProps } from '../input/input';
import theme from '../theme/select-menu';

/** The props of the search field a caller may set: `{ placeholder, icon }`. */
export type SearchInputOptions = InputProps;

/** The height of a line, by the size of the control: a virtual list computes with it. */
const ROW_HEIGHT: Readonly<Record<string, number>> = { xs: 24, sm: 28, md: 32, lg: 36, xl: 40 };
/** Lines a virtual list draws above and below the ones in sight. */
const OVERSCAN = 12;
/** The search is taken back once the list has faded out. */
const EXIT_TIME = 100;

/** A button that shows one of several answers and opens a list of them, which can be searched. */
@Component({
  selector: 'ui-select-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiButton, UiDynamic, UiHiddenInput, UiIcon, UiListItem, UiOptionContent, UiPopper, UiPortal, UiPresence],
  viewProviders: [hiddenFormField, outsideFieldGroup],
  host: { 'data-host': '' },
  templateUrl: './select-menu.html',
})
export class UiSelectMenu<T = unknown> extends UiSelectControl<T> {
  private readonly locale = useLocale();
  protected readonly clearIcon = useAppConfig().ui.icons['close'];
  protected readonly Input = UiInput;

  readonly valueKey = input<string>();
  /** How a value is told from another: by one of its properties, or by a function. */
  readonly by = input<CompareBy>();
  /** The search field over the list: `false` for none, or props of its own. */
  readonly searchInput = input(true, { transform: orDefault<boolean | SearchInputOptions>(true) });
  readonly searchTerm = model('');
  /** The properties of an item that are searched; its label alone without them. */
  readonly filterFields = input<readonly string[]>();
  /** Shows every item whatever is searched, where the caller finds them itself. */
  readonly ignoreFilter = input<boolean>();
  /** A button that takes the answer back. The value is `null` then. */
  readonly clear = input<boolean>();
  /** Draws only the lines in sight, for a list of hundreds. The lines are all of one height. */
  readonly virtualize = input<boolean>();

  protected override readonly compareBy = computed(() => this.by());
  protected readonly isOpen = signal(false);
  protected readonly presence = usePresence(this.isOpen);
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly scope = viewChild<ElementRef<HTMLElement>>('scope');
  private readonly viewport = viewChild<ElementRef<HTMLElement>>('viewport');
  protected readonly list = new ItemList({
    container: () => this.scope()?.nativeElement, movesFocus: () => !this.searchInput(), keepsHighlight: true,
  });
  private searchReset: ReturnType<typeof setTimeout> | undefined;

  /** A native input stands beside it in a form. */
  protected readonly inForm = signal(false);
  protected readonly listId = `${this.contentId}-list`;
  protected readonly buttonId = computed(() => this.field.id() ?? `${this.contentId}-button`);
  protected readonly placement = computed(() => contentPlacement(this.content(), { side: 'bottom', sideOffset: 8, collisionPadding: 8 }));
  protected readonly styles = componentTheme('selectMenu', theme, () => ({ ...this.variants(), virtualize: !!this.virtualize() }));
  protected readonly isClearable = computed(() => !!this.clear() && !this.field.disabled() && this.shown() !== undefined);
  protected readonly nativeValue = computed(() => (typeof this.value() === 'object' ? '' : String(this.value() ?? '')));

  protected readonly found = computed(() => (this.ignoreFilter() ? this.groups() : filterGroups(this.groups(), this.searchTerm(), {
    isStructural: item => !isChoice(item),
    textsOf: item => this.searchedTexts(item),
  })));
  protected readonly isEmpty = computed(() => !this.found().some(group => group.some(isChoice)));
  protected readonly emptyText = computed(() => {
    const searchTerm = this.searchTerm();
    return searchTerm ? this.locale.t('selectMenu.noMatch', { searchTerm }) : this.locale.t('selectMenu.noData');
  });
  protected readonly searchProps = computed(() => {
    const own = this.searchInput();
    return {
      'size': this.drawnSize(),
      'placeholder': this.locale.t('selectMenu.search'),
      'variant': 'none',
      ...(typeof own === 'object' ? own : undefined),
      'data-slot': 'input',
      'class': this.styles().input({ class: this.ui()?.['input'] }),
      'role': 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': this.isOpen(),
      'aria-controls': this.listId,
      'aria-activedescendant': this.list.highlighted()?.id,
      'modelValue': this.searchTerm(),
      'onUpdate:modelValue': (term: string) => this.searchTerm.set(term),
    };
  });

  /** The part of a virtual list that is in sight. */
  private readonly sight = signal({ top: 0, height: 0 });
  protected readonly rowHeight = computed(() => ROW_HEIGHT[this.drawnSize()] ?? ROW_HEIGHT['md']!);
  protected readonly allRows = computed(() => this.found().flat());
  protected readonly rows = computed(() => {
    const { top, height } = this.sight();
    const from = Math.max(Math.floor(top / this.rowHeight()) - OVERSCAN, 0);
    const to = Math.ceil((top + height) / this.rowHeight()) + OVERSCAN;
    return this.allRows().slice(from, to).map((item, at) => ({ item, index: from + at }));
  });

  constructor() {
    super();
    onMounted(() => this.inForm.set(!!this.button().nativeElement.closest('form')));
    onDestroy(() => clearTimeout(this.searchReset));
    afterRenderEffect((onCleanup) => {
      const element = this.panel()?.nativeElement;
      const scope = this.scope()?.nativeElement;
      if (element && scope) onCleanup(untracked(() => this.openPanel(element, scope)));
    });
    this.keepHighlight();
  }

  protected toggle(): void {
    if (this.isOpen()) {
      this.close();
      return;
    }
    clearTimeout(this.searchReset);
    this.isOpen.set(true);
    this.field.emitFormFocus();
  }

  private close(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.field.emitFormBlur();
    this.searchReset = setTimeout(() => this.searchTerm.set(''), EXIT_TIME);
  }

  protected onButtonKey(event: KeyboardEvent): void {
    if (this.isOpen() || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    this.toggle();
  }

  protected async onKey(event: KeyboardEvent): Promise<void> {
    if (this.virtualize() && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      const toFirst = event.key === 'Home';
      await this.scrollTo(toFirst ? 0 : this.allRows().length - 1);
      this.list.move(toFirst ? 'first' : 'last');
    }
    else if (this.searchInput()) this.list.answerKey(event);
    else this.list.answerListKey(event);
  }

  /** The list is in its place: goes to the chosen item, or to the first. */
  protected async onPlaced(): Promise<void> {
    const selected = this.selected();
    if (this.virtualize()) await this.scrollTo(selected ? this.allRows().indexOf(selected) : 0);
    this.list.highlight(this.scope()?.nativeElement.querySelector<HTMLElement>('[data-state=checked]:not([data-disabled])') ?? this.list.items()[0]);
  }

  protected onScroll(): void {
    const viewport = this.viewport()?.nativeElement;
    if (this.virtualize() && viewport) this.sight.set({ top: viewport.scrollTop, height: viewport.clientHeight });
  }

  protected choose(item: DrawnItem, event: Event): void {
    if (!this.isOpen() || item.option?.disabled) return;
    if (askHandler(event.currentTarget!, 'select-menu.select', undefined, item.option?.onSelect)) return;
    if (!this.isSelected(item)) this.value.set(item.value as T);
    this.close();
  }

  protected clearValue(event: Event): void {
    event.stopPropagation();
    this.searchTerm.set('');
    this.value.set(null);
  }

  private searchedTexts({ item, option, label }: DrawnItem): string[] {
    const fields = this.filterFields() ?? [this.labelKey()];
    if (!option) return [label ?? String(item)];
    const values = fields.flatMap(field => (option as Readonly<Record<string, unknown>>)[field]);
    return values.filter(value => value !== undefined && value !== null).map(String);
  }

  /** What is typed leads to the best answer, and items that come late to the first of them. */
  private keepHighlight(): void {
    let searched = '';
    afterRenderEffect(() => {
      const term = this.searchTerm();
      this.found();
      untracked(() => {
        const isNewSearch = term !== searched;
        searched = term;
        if (!this.isOpen() || !(isNewSearch || !this.list.highlighted()?.isConnected)) return;
        const [first] = this.list.items();
        if (first) this.list.highlight(first);
        else this.list.reset();
      });
    });
  }

  /** Brings a line of a virtual list into sight, and so into the page. */
  private async scrollTo(index: number): Promise<void> {
    const viewport = this.viewport()?.nativeElement;
    if (!viewport) return;
    viewport.scrollTop = index * this.rowHeight();
    this.onScroll();
    await nextRender();
  }

  private openPanel(element: HTMLElement, scope: HTMLElement): () => void {
    const button = this.button().nativeElement;
    const own = () => this.content() ?? {};
    const steps = [
      openLayer(element, {
        dismiss: () => this.close(),
        handlers: () => ({
          ...own(),
          onPointerDownOutside: (event) => {
            own().onPointerDownOutside?.(event);
            // The button and its label close it by their own click.
            const target = event.target as Element;
            if (button.contains(target) || target.closest('label')?.control === button) event.preventDefault();
          },
          onFocusOutside: (event) => {
            event.preventDefault();
            if (this.isOpen()) focusElement(tabbableCandidates(scope)[0] ?? scope);
          },
        }),
      }),
      openFocusScope(scope, {
        loop: true,
        handlers: () => ({
          onCloseAutoFocus: (event) => {
            this.list.reset();
            // A press on another field closed it: the focus is there.
            const active = document.activeElement;
            if (active && active !== document.body && !element.contains(active)) event.preventDefault();
            else giveFocusBack(event, own(), button);
          },
        }),
      }),
      hideOthers(element),
      addFocusGuards(),
    ];
    return () => runAll(steps.toReversed());
  }
}

export type SelectMenuProps = InputsOf<UiSelectMenu>;
