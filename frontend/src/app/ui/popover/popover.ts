import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, contentChildren, input, output, untracked, viewChild } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { InputsOf } from '../core/component-inputs';
import { contentAttrs, contentPlacement, ignoreRemovedTargets } from '../core/overlay/content';
import type { FloatingContent } from '../core/overlay/content';
import { controlled } from '../core/overlay/controlled';
import { runAll, uniqueId } from '../core/overlay/dom';
import { addFocusGuards } from '../core/overlay/focus-scope';
import type { FocusHandlers } from '../core/overlay/focus-scope';
import type { LayerHandlers } from '../core/overlay/layers';
import { openBesidePage } from '../core/overlay/page-panel';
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
import theme from '../theme/popover';

/**
 * A small panel beside the button that opens it, which stands between its tags. The slot `content` is the panel's, and
 * gets `close`.
 */
@Component({
  selector: 'ui-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiPopper, UiPopperArrow, UiPortal, UiPresence],
  host: { 'data-host': '', 'data-trigger-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    @if (slotTemplates()?.['default']; as own) {
      <ng-container [ngTemplateOutlet]="own" />
    } @else {
      <ng-content />
    }
    @if (presence.present()) {
      <ng-template uiPortal>
        <div [uiPopper]="trigger()" uiPopperName="popover" [uiPopperPlacement]="placement()">
          <div
            #panel
            data-slot="content"
            role="dialog"
            tabindex="-1"
            [id]="contentId"
            [attr.aria-labelledby]="trigger()?.id"
            [attr.data-state]="isOpen() ? 'open' : 'closed'"
            [uiPresence]="presence"
            [class]="styles().content({ class: [!trigger() && rootClass(), ui()?.['content']] })"
            [uiAttrs]="attrs()"
          >
            <ng-container [ngTemplateOutlet]="slots()['content'] ?? null" [ngTemplateOutletContext]="{ close }" />
            @if (arrow()) {
              <ui-popper-arrow [rootClass]="styles().arrow({ class: ui()?.['arrow'] })" />
            }
          </div>
        </div>
      </ng-template>
    }
  `,
})
export class UiPopover {
  readonly open = input<boolean>();
  readonly defaultOpen = input<boolean>();
  readonly openChange = output<boolean>();
  /** Where the panel stands, handlers of it (`onOpenAutoFocus`...) and attributes for it. */
  readonly content = input<FloatingContent>();
  readonly arrow = input<boolean>();
  /** Whether Escape and a press outside close it. */
  readonly dismissible = input(true, { transform: orDefault(true) });
  readonly rootClass = input<ClassValue>();
  readonly ui = input<UiOverrides>();
  /** Escape or a press outside was refused. */
  readonly closePrevent = output<void>();

  /** Its button too, by the name `default`, where code draws it (`UiDynamic`) and there are no tags to put it between. */
  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly isOpen = controlled(this.open, this.openChange, () => this.defaultOpen() ?? false);
  protected readonly presence = usePresence(this.isOpen);
  protected readonly close = () => this.isOpen.set(false);
  protected readonly contentId = uniqueId('popover-content');
  protected readonly trigger = projectedTrigger();
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  protected readonly placement = computed(() => contentPlacement(this.content(), { side: 'bottom', sideOffset: 8, collisionPadding: 8 }));
  protected readonly attrs = computed(() => contentAttrs(this.content()));
  protected readonly styles = componentTheme('popover', theme, () => ({ side: this.placement().side }));

  constructor() {
    identifyTrigger(this.trigger, 'popover-trigger');
    bindTrigger(this.trigger, {
      attrs: () => ({
        'aria-haspopup': 'dialog',
        'aria-expanded': this.isOpen(),
        'aria-controls': this.isOpen() ? this.contentId : undefined,
        'data-state': this.isOpen() ? 'open' : 'closed',
      }),
      listeners: { click: () => this.isOpen.set(!this.isOpen()) },
      classes: () => cx(this.rootClass()),
    });
    afterRenderEffect((onCleanup) => {
      const element = this.panel()?.nativeElement;
      if (!element) return;
      const steps = untracked(() => [
        openBesidePage(element, { handlers: () => this.handlers(), close: this.close, opener: this.trigger() }),
        addFocusGuards(),
      ]);
      onCleanup(() => runAll(steps));
    });
  }

  private handlers(): LayerHandlers & FocusHandlers {
    const content = this.content() ?? {};
    if (this.dismissible()) return {
      ...content,
      onPointerDownOutside: (event) => {
        content.onPointerDownOutside?.(event);
        ignoreRemovedTargets(event);
      },
    };
    const refuse = (event: Event) => {
      event.preventDefault();
      this.closePrevent.emit();
    };
    return { ...content, onInteractOutside: refuse, onEscapeKeyDown: refuse };
  }
}

export type PopoverProps = InputsOf<UiPopover>;
