import { NgTemplateOutlet } from '@angular/common';
import { booleanAttribute, Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { UiContainer } from '@ui/container/container';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { usePageTrail, useTrailAtTop } from '@app/composables/use-page-trail';

/**
 * The place of a page's trail: its breadcrumb, which the slot draws as the
 * design has it, in the room its class gives it. Nothing, that room included,
 * on a page whose store left it out or put it in a section of its own
 * (`providePageTrail`, the `page_trail` element, which then draws the slot).
 */
@Component({
  selector: 'app-page-trail',
  imports: [NgTemplateOutlet, UiAttrs, UiContainer],
  host: { 'data-host': '' },
  templateUrl: './trail.html',
})
export class PageTrail {
  /** In a container of the store's measure. */
  readonly contained = input(false, { transform: booleanAttribute });

  /** Whether the page has room for it here. A section that holds it draws it all the same. */
  readonly shown = input<boolean, boolean | undefined>(true, { transform: orDefault<boolean>(true) });

  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly cx = cx;

  private readonly trail = usePageTrail();
  private readonly atTop = useTrailAtTop();
  protected readonly here = computed(() => this.shown() && this.atTop());

  constructor() {
    if (this.trail) this.trail.crumbs.update((current) => current ?? (() => this.defaultSlot()));
  }
}
