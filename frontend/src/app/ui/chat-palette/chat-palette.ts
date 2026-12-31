import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, InjectionToken, computed, contentChildren, input } from '@angular/core';
import type { Signal } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/chat-palette';

/** A palette draws its messages compact and its prompt as its own lower edge, which they ask for here. */
export const CHAT_PALETTE = new InjectionToken<{ promptClass: Signal<string> }>('ui.chat-palette');

/** A conversation in a panel: messages between its tags, and a `prompt` slot under them for the `ui-chat-prompt`. */
@Component({
  selector: 'ui-chat-palette',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs],
  providers: [{ provide: CHAT_PALETTE, useExisting: UiChatPalette }],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <div data-slot="root" [class]="styles().root({ class: [ui()?.['root'], rootClass()] })" [uiAttrs]="rootAttrs()">
      <div data-slot="content" [class]="styles().content({ class: ui()?.['content'] })"><ng-content /><ng-container [ngTemplateOutlet]="slots()['default']" /></div>
      <ng-container [ngTemplateOutlet]="slots()['prompt'] ?? null" />
    </div>
  `,
})
export class UiChatPalette {
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly styles = componentTheme('chatPalette', theme, () => ({}));
  readonly promptClass = computed(() => this.styles().prompt({ class: this.ui()?.['prompt'] }));
}
