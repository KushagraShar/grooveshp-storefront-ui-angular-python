import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, inject, input, model, output } from '@angular/core';
import { CHAT_PALETTE } from '../chat-palette/chat-palette';
import type { ChatStatus } from '../chat-prompt-submit/chat-prompt-submit';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiTextarea } from '../textarea/textarea';
import theme from '../theme/chat-prompt';

/** Safari ends a composition before the Enter that ended it arrives, so for this long after it Enter is still the IME's. */
const COMPOSITION_ENDS_MS = 50;

/**
 * The field a message is written in. Enter sends it, Shift+Enter starts a new line and Escape leaves the field.
 *
 * Between its tags stands what is drawn beside the text, such as `ui-chat-prompt-submit`. Slots: `header` and `footer`.
 */
@Component({
  selector: 'ui-chat-prompt',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiTextarea],
  host: { 'data-host': '' },
  template: `
    <ng-content select="[uiSlot]" />
    <form
      method="post"
      [attr.data-slot]="palette ? 'prompt' : 'root'"
      [class]="styles().root({ class: [ui()?.['root'], palette?.promptClass(), rootClass()] })"
      (submit)="send($event)"
    >
      @if (slots()['header']; as header) {
        <div data-slot="header" [class]="styles().header({ class: ui()?.['header'] })"><ng-container [ngTemplateOutlet]="header" /></div>
      }
      <ui-textarea
        [(modelValue)]="modelValue"
        [placeholder]="placeholder() ?? t('chatPrompt.placeholder')"
        [disabled]="disabled()"
        [variant]="'none'"
        [fixed]="true"
        [rows]="rows()"
        [maxrows]="maxrows()"
        [autoresize]="true"
        [autofocus]="autofocus()"
        [ui]="{ base: styles().base({ class: ui()?.['base'] }) }"
        [rootClass]="styles().body({ class: ui()?.['body'] })"
        [rootAttrs]="{ ...rootAttrs(), 'data-slot': 'body' }"
        (keydown)="onKeydown($event)"
        (compositionend)="onCompositionEnd()"
      ><ng-content /><ng-container [ngTemplateOutlet]="slots()['default']" /></ui-textarea>
      @if (slots()['footer']; as footer) {
        <div data-slot="footer" [class]="styles().footer({ class: ui()?.['footer'] })"><ng-container [ngTemplateOutlet]="footer" /></div>
      }
    </form>
  `,
})
export class UiChatPrompt {
  protected readonly t = useLocale().t;
  protected readonly palette = inject(CHAT_PALETTE, { optional: true });

  readonly modelValue = model<string>('');
  readonly placeholder = input<string>();
  readonly status = input<ChatStatus>();
  readonly disabled = input<boolean>();
  readonly color = input<string>();
  readonly variant = input<string>();
  readonly rows = input(1, { transform: orDefault(1) });
  readonly maxrows = input<number>();
  readonly autofocus = input(true, { transform: orDefault(true) });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  /** For the field, such as `maxlength`. */
  readonly rootAttrs = input<RootAttrs>();

  /** A message is to be sent: there is one, and no answer on its way. */
  readonly submitted = output<Event>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  protected readonly styles = componentTheme('chatPrompt', theme, () => ({ color: this.color(), variant: this.variant() }));
  private readonly isBusy = computed(() => this.status() === 'submitted' || this.status() === 'streaming');
  private compositionEnded = 0;

  protected send(event: Event): void {
    event.preventDefault();
    if (this.modelValue().trim() && !this.isBusy()) this.submitted.emit(event);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') (event.target as HTMLElement).blur();
    if (event.key !== 'Enter' || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
    // Enter also picks a word in an IME, which is no message yet. Safari gives such an Enter the key code 229.
    const isComposing = event.isComposing || event.keyCode === 229 || event.timeStamp - this.compositionEnded < COMPOSITION_ENDS_MS;
    if (!isComposing) this.send(event);
  }

  protected onCompositionEnd(): void {
    this.compositionEnded = performance.now();
  }
}
