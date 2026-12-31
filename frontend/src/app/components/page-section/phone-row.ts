import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { useMediaQuery } from '@core/browser';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { useStoreI18n } from '@app/composables/use-store-i18n';
import { MESSAGES } from './phone-row.i18n';

/**
 * The frame of a list that runs as a row to swipe on a phone (`row`) and is
 * its own grid from `sm` up. The row reaches the viewport's edges, taking the
 * container's gutters back as its own padding (`--band-gutter` where a band's
 * are not `ui-container`'s), and the next item peeks in
 * (`PHONE_ROW_ITEM` on each). Its items may hold nothing focusable, so the row
 * itself takes the keyboard: a named, focusable region, as WCAG's
 * scrollable-region rule asks.
 *
 * From `sm` up nothing scrolls, so it is no region and no tab stop there; the
 * server, which does not know the width, draws it as one.
 *
 * `relative`: an overflow clips only the absolute boxes whose containing block
 * it is, and a card's screen-reader text would widen the page otherwise. It
 * clips above and below too, so it leaves room for the line around a card.
 */
@Component({
  selector: 'app-page-section-phone-row',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  templateUrl: './phone-row.html',
})
export class PageSectionPhoneRow {
  readonly row = input.required<boolean>();

  /** Names the region. */
  readonly label = input<string>();

  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);
  protected readonly i18n = useStoreI18n('components/PageSection/PhoneRow', MESSAGES);
  protected readonly wide = useMediaQuery('(min-width: 40rem)');
}
