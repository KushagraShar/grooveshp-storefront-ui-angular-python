import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, contentChildren, input, output, viewChild } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiCollapse } from '../core/collapse';
import { controlled } from '../core/overlay/controlled';
import { uniqueId } from '../core/overlay/dom';
import { bindTrigger, projectedTrigger } from '../core/overlay/trigger';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/collapsible';

/** A button, which stands between its tags, that shows more under it: the slot `content`. */
@Component({
  selector: 'ui-collapsible',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiCollapse],
  host: { 'data-host': '', 'data-trigger-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <div #root data-slot="root" [attr.data-state]="isOpen() ? 'open' : 'closed'" [attr.data-disabled]="disabled() ? '' : null" [class]="classes()" [uiAttrs]="rootAttrs()">
      @if (slotTemplates()?.['default']; as own) {
        <ng-container [ngTemplateOutlet]="own" />
      } @else {
        <ng-content />
      }
      <div
        #panel="uiCollapse"
        uiCollapse
        data-slot="content"
        [id]="contentId"
        [collapseOpen]="isOpen()"
        [collapseUnmount]="unmountOnHide()"
        [collapseFound]="toggle"
        [attr.data-disabled]="disabled() ? '' : null"
        [class]="styles().content({ class: ui()?.['content'] })"
      >
        @if (panel.drawn()) {
          <ng-container [ngTemplateOutlet]="slots()['content'] ?? null" />
        }
      </div>
    </div>
  `,
})
export class UiCollapsible {
  readonly open = input<boolean>();
  readonly defaultOpen = input<boolean>();
  readonly openChange = output<boolean>();
  readonly disabled = input<boolean>();
  /** `false` keeps what it holds in the page while it is closed, where the browser's own search finds it. */
  readonly unmountOnHide = input(true, { transform: orDefault(true) });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly ui = input<UiOverrides>();

  /** Its button too, by the name `default`, where code draws it (`UiDynamic`) and there are no tags to put it between. */
  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly isOpen = controlled(this.open, this.openChange, () => this.defaultOpen() ?? false);
  protected readonly contentId = uniqueId('collapsible-content');
  protected readonly toggle = () => {
    if (!this.disabled()) this.isOpen.set(!this.isOpen());
  };

  protected readonly styles = componentTheme('collapsible', theme);
  protected readonly classes = computed(() => this.styles().root({ class: [this.ui()?.['root'], this.rootClass()] }));
  private readonly root = viewChild<ElementRef<HTMLElement>>('root');

  constructor() {
    bindTrigger(projectedTrigger(this.root), {
      attrs: () => ({
        'aria-controls': this.contentId,
        'aria-expanded': this.isOpen(),
        'data-state': this.isOpen() ? 'open' : 'closed',
        'data-disabled': this.disabled() ? '' : undefined,
        'disabled': this.disabled() ? '' : undefined,
      }),
      listeners: { click: this.toggle },
    });
  }
}
