import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, contentChildren, input } from '@angular/core';
import { UiSlot, slotMap } from '../ui/core/slot';
import { cx } from '../ui/core/tv';
import type { ClassValue } from '../ui/core/tv';
import { useI18n } from './i18n';
import type { Texts } from './i18n';

/** Marks where a slot goes in a text. Private-use characters, which no text holds. */
const START = '\uE000';
const END = '\uE001';

/** A translated text with elements in its placeholders: `{when}` is drawn by the slot `when`. */
@Component({
  selector: 'app-translated-text',
  imports: [NgTemplateOutlet],
  host: { 'data-host': '' },
  template: `
    <ng-template #parts>@for (part of pieces(); track $index) {@if (part.slot) {<ng-container [ngTemplateOutlet]="part.slot" />} @else {{{ part.text }}}}</ng-template>
    @switch (tag()) {
      @case ('p') { <p [class]="cx(rootClass())"><ng-container [ngTemplateOutlet]="parts" /></p> }
      @case ('span') { <span [class]="cx(rootClass())"><ng-container [ngTemplateOutlet]="parts" /></span> }
      @default { <ng-container [ngTemplateOutlet]="parts" /> }
    }
  `,
})
export class TranslatedText {
  readonly keypath = input.required<string>();
  readonly tag = input<'p' | 'span'>();
  /** How many of something the text is about. */
  readonly plural = input<number>();
  /** The texts of the component that asks. */
  readonly i18n = input<Texts>();
  readonly rootClass = input<ClassValue>();
  protected readonly cx = cx;

  private readonly slotRefs = contentChildren(UiSlot);
  private readonly slots = slotMap(this.slotRefs);
  private readonly global = useI18n();

  protected readonly pieces = computed(() => {
    const slots = this.slots();
    const { t } = this.i18n() ?? this.global;
    const marks = Object.fromEntries(Object.keys(slots).map(name => [name, `${START}${name}${END}`]));
    const plural = this.plural();
    const text = plural === undefined ? t(this.keypath(), marks) : t(this.keypath(), marks, plural);
    return text.split(new RegExp(`(${START}[^${END}]*${END})`)).filter(Boolean).map(piece => (piece.startsWith(START)
      ? { text: '', slot: slots[piece.slice(1, -1)] }
      : { text: piece, slot: undefined }));
  });
}
