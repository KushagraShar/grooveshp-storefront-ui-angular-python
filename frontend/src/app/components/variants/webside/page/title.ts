import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { defaultSlot } from '@ui/core/default-slot';
import { UiPrimitive } from '@ui/core/primitive';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

@Component({
  selector: 'app-webside-page-title',
  imports: [NgTemplateOutlet, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './title.html',
})
export class WebsidePageTitle {
  readonly text = input<string, string | undefined>('', { transform: orDefault<string>('') });

  /** `h2` where another part of the page has its h1 (`anchorHeading`). */
  readonly level = input<'h1' | 'h2', 'h1' | 'h2' | undefined>('h1', { transform: orDefault<'h1' | 'h2'>('h1') });

  readonly rootClass = input<ClassValue>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly cx = cx;
}
