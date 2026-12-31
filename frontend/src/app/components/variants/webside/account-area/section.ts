import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { useId } from '@core/id';
import { UiCard } from '@ui/card/card';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { UiIcon } from '@ui/icon/icon';

/**
 * One section of webside's Security page: a card whose header carries
 * the section's icon in a tinted circle, its heading (an `<h2>` the
 * section is labelled by, so a screen reader's landmark list names each
 * one), a line saying what it is for, and its own action beside them.
 * A link that jumps to a section (its `id`) stops it clear of the sticky
 * header.
 */
@Component({
  selector: 'app-webside-account-area-section',
  imports: [NgTemplateOutlet, UiCard, UiIcon, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './section.html',
})
export class WebsideAccountAreaSection {
  readonly title = input.required<string>();
  readonly icon = input.required<string>();
  readonly description = input<string>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);
  protected readonly headingId = useId();
}
