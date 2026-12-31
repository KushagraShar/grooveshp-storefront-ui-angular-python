import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input } from '@angular/core';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

@Component({
  selector: 'app-webside-empty-state',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  templateUrl: './state.html',
})
export class WebsideEmptyState {
  readonly title = input<string, string | undefined>('Empty', { transform: orDefault<string>('Empty') });
  readonly description = input<string, string | undefined>('', { transform: orDefault<string>('') });
  readonly rootClass = input<ClassValue>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly cx = cx;
}
