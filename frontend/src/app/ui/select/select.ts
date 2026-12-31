import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, input, signal, untracked, viewChild } from '@angular/core';
import { onMounted } from '@core/lifecycle';
import { UiAttrs } from '../core/attrs';
import type { InputsOf } from '../core/component-inputs';
import { hiddenFormField } from '../core/form-field';
import { ItemList, UiListItem } from '../core/item-list';
import { UiOptionContent } from '../core/option-content';
import { contentPlacement } from '../core/overlay/content';
import { askHandler, listen, runAll } from '../core/overlay/dom';
import { openOverPage } from '../core/overlay/page-panel';
import { UiPopper } from '../core/overlay/popper';
import { UiPortal } from '../core/overlay/portal';
import { UiPresence, usePresence } from '../core/overlay/presence';
import { UiSelectControl } from '../core/select-control';
import type { DrawnItem } from '../core/select-items';
import { componentTheme, orDefault } from '../core/theme';
import { UiVisuallyHidden } from '../core/visually-hidden';
import { UiIcon } from '../icon/icon';
import theme from '../theme/select';

/** How far the pointer moves with the button held before letting go chooses the item under it. */
const PRESS_SLACK = 10;

/** A button that shows one of several answers and opens a list of them, as a native `<select>` does. */
@Component({
  selector: 'ui-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiIcon, UiListItem, UiOptionContent, UiPopper, UiPortal, UiPresence, UiVisuallyHidden],
  viewProviders: [hiddenFormField],
  host: { 'data-host': '' },
  templateUrl: './select.html',
})
export class UiSelect<T = unknown> extends UiSelectControl<T> {
  /** Hint for the browser's form filler, which writes into the native select behind this one. */
  readonly autocomplete = input<string>();
  readonly valueKey = input<string | undefined, string | undefined>('value', { transform: orDefault<string | undefined>('value') });

  protected readonly isOpen = signal(false);
  protected readonly presence = usePresence(this.isOpen);
  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  protected readonly list = new ItemList({ container: () => this.panel()?.nativeElement });
  /** Where the press that opened the list was, until it is let go of. */
  private pressedAt: { x: number; y: number } | undefined;

  /** A native select stands behind this one in a form. */
  protected readonly inForm = signal(false);
  protected readonly placement = computed(() => contentPlacement(this.content(), { side: 'bottom', sideOffset: 8, align: 'start', collisionPadding: 8 }));
  protected readonly styles = componentTheme('select', theme, () => ({ ...this.variants(), position: 'popper' }));

  constructor() {
    super();
    onMounted(() => this.inForm.set(!!this.button().nativeElement.closest('form')));
    afterRenderEffect((onCleanup) => {
      const element = this.panel()?.nativeElement;
      if (!element) return;
      const steps = untracked(() => [openOverPage(element, {
        close: () => this.close(),
        opener: this.button().nativeElement,
        handlers: () => ({
          ...this.content(),
          onOpenAutoFocus: (event) => {
            event.preventDefault();
            element.focus({ preventScroll: true });
          },
          onCloseAutoFocus: (event) => {
            this.list.reset();
            this.content()?.onCloseAutoFocus?.(event);
          },
        }),
      }), this.awaitRelease(element)]);
      onCleanup(() => runAll(steps));
    });
  }

  protected open(): void {
    if (this.isOpen() || this.field.disabled()) return;
    this.isOpen.set(true);
    this.field.emitFormFocus();
  }

  private close(): void {
    if (!this.isOpen()) return;
    this.isOpen.set(false);
    this.field.emitFormBlur();
  }

  protected onPointerDown(event: PointerEvent): void {
    // A touch may be the start of a scroll: it opens the list as it is let go of.
    if (event.pointerType === 'touch' || event.button !== 0 || event.ctrlKey) return;
    this.pressedAt = { x: event.pageX, y: event.pageY };
    this.open();
  }

  protected onKey(event: KeyboardEvent): void {
    if (!['Enter', ' ', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    this.open();
  }

  /** The list is in its place: goes to the chosen item, or to the first. */
  protected onPlaced(): void {
    const element = this.panel()?.nativeElement;
    this.list.highlight(element?.querySelector<HTMLElement>('[data-state=checked]:not([data-disabled])') ?? this.list.items()[0]);
  }

  protected onListKey(event: KeyboardEvent): void {
    if (event.key === 'Tab') event.preventDefault();
    this.list.answerListKey(event);
  }

  /**
   * The button may be held down, moved over an item and let go of there, which chooses it. Let go of where it was pressed,
   * it does not choose the item that happens to have opened under the pointer.
   */
  private awaitRelease(element: HTMLElement): () => void {
    const start = this.pressedAt;
    this.pressedAt = undefined;
    if (!start) return () => {};
    return listen(document, 'pointerup', (event) => {
      const isStill = Math.abs(event.pageX - start.x) <= PRESS_SLACK && Math.abs(event.pageY - start.y) <= PRESS_SLACK;
      if (isStill) event.preventDefault();
      else if (!element.contains(event.target as Node)) this.close();
    }, { capture: true, once: true });
  }

  protected choose(item: DrawnItem, event: Event): void {
    if (event.defaultPrevented || !this.isOpen() || item.option?.disabled) return;
    if (askHandler(event.currentTarget!, 'select.select', undefined, item.option?.onSelect)) return;
    this.value.set(item.value as T);
    this.close();
  }

  /** The browser filled the form in. */
  protected onAutofill(event: Event): void {
    const text = (event.target as HTMLSelectElement).value;
    const item = this.choices().find(({ value }) => String(value) === text);
    if (item) this.value.set(item.value as T);
  }

  protected readonly asText = String;
}

export type SelectProps = InputsOf<UiSelect>;
