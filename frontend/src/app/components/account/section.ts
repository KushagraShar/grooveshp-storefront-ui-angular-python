import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input } from '@angular/core';
import { useId } from '@core/id';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';

/**
 * One section of an account page, as the boards draw them: a card with
 * its heading, a line saying what it is for, its own action beside the
 * heading (under it on a phone, as wide as the card), then its content.
 *
 * The heading is an `<h2>` labelling the section, so a screen reader's
 * landmark list names each one. A link that jumps to a section (its `id`)
 * stops it clear of the sticky header.
 */
@Component({
  selector: 'app-account-section',
  imports: [NgTemplateOutlet, UiAttrs],
  host: { 'data-host': '' },
  templateUrl: './section.html',
})
export class AccountSection {
  readonly title = input.required<string>();
  readonly description = input<string>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  protected readonly headingId = useId();
}
