import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, contentChildren, input, model, signal, viewChild } from '@angular/core';
import { watch } from '@core/reactivity';
import { useRouter } from '@core/routing/router';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { listen, runAll } from '../core/overlay/dom';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiSlideover } from '../slideover/slideover';
import handleTheme from '../theme/dashboard-resize-handle';
import theme from '../theme/dashboard-sidebar';

/**
 * A pane at the side of a `ui-dashboard-group`, as wide as the user drags it. On a narrow screen it is a panel that slides
 * in, and `open` says whether it is there.
 *
 * Slots: `header`, `default` and `footer`. All are templates, since what they hold is drawn in the pane and in the panel.
 */
@Component({
  selector: 'ui-dashboard-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiSlideover],
  host: { 'data-host': '' },
  templateUrl: './dashboard-sidebar.html',
})
export class UiDashboardSidebar {
  protected readonly t = useLocale().t;

  readonly id = input.required<string>();
  readonly open = model(false);
  readonly side = input<'left' | 'right', 'left' | 'right' | undefined>('left', { transform: orDefault<'left' | 'right'>('left') });
  readonly resizable = input<boolean>();
  /** Pixels, like the other two sizes. */
  readonly minSize = input.required<number>();
  readonly maxSize = input.required<number>();
  readonly defaultSize = input.required<number>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly pane = viewChild.required<ElementRef<HTMLElement>>('pane');
  protected readonly elementId = computed(() => `dashboard-sidebar-${this.id()}`);
  private readonly dragged = signal<number | undefined>(undefined);
  protected readonly size = computed(() => this.dragged() ?? this.defaultSize());
  protected readonly isDragging = signal(false);

  protected readonly styles = componentTheme('dashboardSidebar', theme, () => ({ side: this.side() }));
  private readonly handleStyles = componentTheme('dashboardResizeHandle', handleTheme, () => ({}));
  protected readonly handleClasses = computed(() => this.handleStyles().base({ class: this.styles().handle({ class: this.ui()?.['handle'] }) }));
  protected readonly menuUi = computed(() => ({
    overlay: this.styles().overlay({ class: this.ui()?.['overlay'] }),
    content: this.styles().content({ class: this.ui()?.['content'] }),
  }));

  constructor() {
    const { currentRoute } = useRouter();
    watch(() => currentRoute().fullPath, () => this.open.set(false));
  }

  protected startDrag(event: PointerEvent): void {
    const startWidth = this.pane().nativeElement.getBoundingClientRect().width;
    if (!startWidth) return;
    event.preventDefault();
    event.stopPropagation();
    const handle = event.currentTarget as HTMLElement;
    const startX = event.clientX;
    // Its moves come here even while the pointer is over the page's preview, which is a document of its own.
    handle.setPointerCapture(event.pointerId);
    this.isDragging.set(true);
    const end = () => {
      this.isDragging.set(false);
      runAll(listeners);
    };
    const listeners = [
      listen(handle, 'pointermove', ({ clientX }) => {
        const wider = this.side() === 'left' ? clientX - startX : startX - clientX;
        this.dragged.set(Math.min(this.maxSize(), Math.max(this.minSize(), startWidth + wider)));
      }),
      listen(handle, 'pointerup', end),
      listen(handle, 'pointercancel', end),
    ];
  }

  protected resetSize(): void {
    this.dragged.set(undefined);
  }
}
