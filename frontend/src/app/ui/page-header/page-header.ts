import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input } from '@angular/core';
import { UiButton } from '../button/button';
import type { ButtonOptions } from '../button/button';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { UiPrimitive, resolveAs } from '../core/primitive';
import type { AsValue } from '../core/primitive';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/page-header';

/** The head of a page of text: its title, what it is about, and buttons beside them. */
@Component({
  selector: 'ui-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDynamic, UiPrimitive],
  host: { 'data-host': '' },
  templateUrl: './page-header.html',
})
export class UiPageHeader {
  protected readonly Button = UiButton;

  readonly as = input<AsValue>();
  readonly headline = input<string>();
  readonly title = input<string>();
  readonly description = input<string>();
  readonly links = input<readonly ButtonOptions[]>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly tags = computed(() => resolveAs(this.as(), { root: 'div', title: 'h1' }));
  protected readonly styles = componentTheme('pageHeader', theme, () => ({ title: !!this.title() || !!this.slots()['title'] }));
}
