import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { UiPrimitive } from '../core/primitive';
import type { ElementTag } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/marquee';

/**
 * A row that moves without end. It is made of copies of what it holds, which is therefore a template; `index` tells the
 * copies apart, so that only the first is read out:
 *
 * ```html
 * <ui-marquee><ng-template uiSlot="default" let-index="index">…</ng-template></ui-marquee>
 * ```
 */
@Component({
  selector: 'ui-marquee',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiPrimitive],
  host: { 'data-host': '' },
  template: `
    <ui-primitive [as]="this.as()" [rootClass]="styles().root({ class: [ui()?.['root'], rootClass()] })" [rootAttrs]="attrs()">
      @for (index of copies(); track index) {
        <div data-slot="content" [class]="styles().content({ class: ui()?.['content'] })">
          <ng-container [ngTemplateOutlet]="slots()['default'] ?? null" [ngTemplateOutletContext]="{ index }" />
        </div>
      }
    </ui-primitive>
  `,
})
export class UiMarquee {
  readonly as = input<ElementTag>();
  readonly pauseOnHover = input<boolean>();
  readonly reverse = input<boolean>();
  readonly orientation = input('horizontal', { transform: orDefault<'horizontal' | 'vertical'>('horizontal') });
  readonly repeat = input(4, { transform: orDefault(4) });
  /** Fades both ends into the ground. */
  readonly overlay = input(true, { transform: orDefault(true) });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly copies = computed(() => Array.from({ length: this.repeat() }, (_, index) => index));
  protected readonly attrs = computed(() => ({ 'data-orientation': this.orientation(), 'data-slot': 'root', ...this.rootAttrs() }));
  protected readonly styles = componentTheme('marquee', theme, () => ({
    pauseOnHover: this.pauseOnHover(), orientation: this.orientation(), reverse: this.reverse(), overlay: this.overlay(),
  }));
}
