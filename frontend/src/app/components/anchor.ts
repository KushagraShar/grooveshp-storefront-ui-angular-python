import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChildren, input, viewChild } from '@angular/core';
import type { TemplateRef } from '@angular/core';
import { useLocalePath } from '@core/i18n';
import type { RouteLocationRaw } from '@core/routing/route-location';
import { UiAttrs } from '@ui/core/attrs';
import type { RootAttrs } from '@ui/core/attrs';
import { defaultSlot } from '@ui/core/default-slot';
import { slotMap, UiSlot } from '@ui/core/slot';
import type { SlotMap } from '@ui/core/slot';
import { orDefault } from '@ui/core/theme';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';
import { UiLink } from '@ui/link/link';
import { LinkTo } from '@ui/link/link-to';

@Component({
  selector: 'app-anchor',
  imports: [LinkTo, NgTemplateOutlet, UiAttrs, UiLink],
  host: { 'data-host': '' },
  templateUrl: './anchor.html',
})
export class Anchor {
  readonly text = input<string, string | undefined>('', { transform: orDefault<string>('') });
  readonly to = input<RouteLocationRaw>();
  readonly href = input<string, string | undefined>('', { transform: orDefault<string>('') });
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();
  readonly slotTemplates = input<SlotMap>();

  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);
  protected readonly cx = cx;
  protected readonly localePath = useLocalePath();
}
