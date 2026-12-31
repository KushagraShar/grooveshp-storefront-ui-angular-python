import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, TemplateRef, computed, contentChildren, input, viewChild } from '@angular/core';
import { UiContainer } from '../container/container';
import type { RootAttrs } from '../core/attrs';
import { defaultSlot } from '../core/default-slot';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/page-section';

/** A part of a page: its words, what stands under them (`body`), and what stands below or beside both (the default slot). */
@Component({
  selector: 'ui-page-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiContainer, UiIcon, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './page-section.html',
})
export class UiPageSection {
  readonly as = input<AsValue>();
  readonly headline = input<string>();
  readonly icon = input<string>();
  readonly title = input<string>();
  readonly description = input<string>();
  readonly orientation = input('vertical', { transform: orDefault<'horizontal' | 'vertical'>('vertical') });
  readonly reverse = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  private readonly content = viewChild.required<TemplateRef<unknown>>('content');
  protected readonly defaultSlot = defaultSlot(this.content, this.slots);

  protected readonly hasHeader = computed(() => {
    const { leading, headline, title, description } = this.slots();
    return [this.icon(), leading, this.headline(), headline, this.title(), title, this.description(), description].some(Boolean);
  });
  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'section', title: 'h2' }));
  protected readonly attrs = computed(() => ({ 'data-orientation': this.orientation(), 'data-slot': 'root', ...this.rootAttrs() }));
  protected readonly styles = componentTheme('pageSection', theme, () => ({
    orientation: this.orientation(),
    reverse: this.reverse(),
    title: !!this.title() || !!this.slots()['title'],
    description: !!this.description() || !!this.slots()['description'],
    body: !!this.slots()['body'],
  }));
}
