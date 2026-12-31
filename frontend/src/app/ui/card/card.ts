import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, contentChildren, input, viewChild } from '@angular/core';
import type { RootAttrs } from '../core/attrs';
import { defaultSlot } from '../core/default-slot';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/card';

/** A box with a head, a body and a foot; a part with nothing in it is left out. */
@Component({
  selector: 'ui-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './card.html',
})
export class UiCard {
  readonly as = input<AsValue>();
  readonly title = input<string>();
  readonly description = input<string>();
  readonly variant = input<string>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'div', title: 'div' }));
  protected readonly styles = componentTheme('card', theme, () => ({ variant: this.variant() }));
}
