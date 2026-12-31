import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, inject, input, viewChild, viewChildren } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { watch } from '@core/reactivity';
import { UiButton } from '../button/button';
import { UiChatMessage } from '../chat-message/chat-message';
import type { ChatMessageData, ChatMessageLook } from '../chat-message/chat-message';
import { CHAT_PALETTE } from '../chat-palette/chat-palette';
import type { ChatStatus } from '../chat-prompt-submit/chat-prompt-submit';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { UiPresence, usePresence } from '../core/overlay/presence';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/chat-messages';
import { ChatScroll } from './chat-scroll';

/**
 * The messages of a conversation. It opens at the end, brings a question just sent to the top, and offers a way back to the
 * end to who has scrolled away from it.
 *
 * Slots: those of `ui-chat-message`, each also given the `message` and whether it is `streaming`; and `indicator`, shown
 * while an answer is awaited.
 */
@Component({
  selector: 'ui-chat-messages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiButton, UiChatMessage, UiPresence, UiSlot],
  host: { 'data-host': '' },
  templateUrl: './chat-messages.html',
})
export class UiChatMessages {
  protected readonly icons = useAppConfig().ui.icons;
  protected readonly t = useLocale().t;
  private readonly inPalette = !!inject(CHAT_PALETTE, { optional: true });

  readonly messages = input<readonly ChatMessageData[]>();
  readonly status = input<ChatStatus>();
  /** Keeps the end in sight as an answer grows, unless the reader has scrolled up. */
  readonly shouldAutoScroll = input<boolean>();
  /** How the visitor's messages look. */
  readonly user = input<ChatMessageLook>();
  /** How the answers look. */
  readonly assistant = input<ChatMessageLook>();
  readonly compact = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);
  protected readonly messageSlots = computed((): SlotMap => {
    const { indicator: _, ...slots } = this.slots();
    return slots;
  });

  private readonly log = viewChild.required<ElementRef<HTMLElement>>('log');
  private readonly drawn = viewChildren(UiChatMessage);

  protected readonly isCompact = computed(() => this.compact() ?? this.inPalette);
  protected readonly styles = componentTheme('chatMessages', theme, () => ({ compact: this.isCompact(), footer: false }));
  protected readonly isAnswering = computed(() => this.status() === 'submitted' || this.status() === 'streaming');
  protected readonly shown = computed(() => {
    const messages = this.messages() ?? [];
    const last = messages.at(-1);
    return messages.filter(({ parts }) => parts?.length).map((message) => {
      const streaming = this.isAnswering() && message.id === last?.id;
      return { message, look: this.lookOf(message.role), context: { message, streaming } };
    });
  });
  protected readonly indicatorLook = computed(() => this.lookOf('assistant'));
  protected readonly showsIndicator = computed(() => {
    if (this.status() !== 'streaming') return this.status() === 'submitted';
    const last = this.messages()?.at(-1);
    return last?.role === 'assistant' && !last.parts?.length;
  });

  protected readonly scroll = new ChatScroll({
    log: () => this.log().nativeElement,
    follows: () => !!this.shouldAutoScroll() && this.status() === 'streaming',
  });
  protected readonly wayBack = usePresence(this.scroll.farFromEnd);

  constructor() {
    watch([this.messages, this.status], ([messages]) => {
      if (messages?.length) this.scroll.checkSoon();
      else this.scroll.reset();
    });
    watch(this.status, (status) => {
      const last = this.messages()?.at(-1);
      if (status === 'submitted' && last?.role === 'user') void this.scroll.showQuestion(() => this.lastQuestion());
    });
  }

  private lookOf(role: string): ChatMessageLook {
    return role === 'user'
      ? { ...this.user(), side: this.user()?.side ?? 'right', variant: this.user()?.variant ?? 'soft' }
      : { ...this.assistant(), side: this.assistant()?.side ?? 'left', variant: this.assistant()?.variant ?? 'naked' };
  }

  private lastQuestion(): HTMLElement | undefined {
    const id = this.messages()?.findLast(message => message.role === 'user')?.id;
    return this.drawn().find(message => message.id() === id)?.element();
  }
}
