import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input } from '@angular/core';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';

/**
 * An account page's heading: its one `<h1>` in the display face, a line
 * under it (`lead`, or the `lead` slot when it holds markup such as a
 * date), and the page's own actions beside it (they wrap under it on a
 * phone).
 */
@Component({
  selector: 'app-account-page-header',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  templateUrl: './page-header.html',
})
export class AccountPageHeader {
  readonly title = input.required<string>();
  readonly lead = input<string>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
}
