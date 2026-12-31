import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChildren, input, viewChild } from '@angular/core';
import type { ElementRef } from '@angular/core';
import { UiAvatar } from '../avatar/avatar';
import type { AvatarOptions } from '../avatar/avatar';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { UiDynamic } from '../core/dynamic';
import { UiSlot, slotMap } from '../core/slot';
import type { SlotMap } from '../core/slot';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/chat-message';

/** A piece of a message. Text is drawn here; any other kind is for the `content` slot. */
export interface ChatMessagePart {
  type: string;
  text?: string;
  [detail: string]: unknown;
}

export interface ChatMessageData {
  id: string;
  role: string;
  parts: readonly ChatMessagePart[];
  metadata?: unknown;
}

/** How the messages of one side of a conversation look. */
export interface ChatMessageLook {
  icon?: string;
  avatar?: AvatarOptions;
  variant?: string;
  color?: string;
  side?: string;
  ui?: UiOverrides;
}

/**
 * One message of a conversation.
 *
 * Slots: `leading`, `content` and `actions`, each given the message (`id`, `role`, `parts`, `metadata`).
 */
@Component({
  selector: 'ui-chat-message',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiAttrs, UiDynamic, UiIcon],
  host: { 'data-host': '' },
  templateUrl: './chat-message.html',
})
export class UiChatMessage {
  readonly id = input<string>();
  readonly role = input<string>();
  readonly parts = input<readonly ChatMessagePart[] | undefined>([]);
  readonly metadata = input<unknown>();
  /** The text, where a message has no parts. */
  readonly content = input<string>();
  readonly icon = input<string>();
  readonly avatar = input<AvatarOptions>();
  readonly variant = input<string>();
  readonly color = input<string>();
  readonly side = input<string>();
  readonly compact = input(false, { transform: orDefault(false) });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly slotTemplates = input<SlotMap>();
  /** What the slots are given besides the message, by a list of messages that forwards its own. */
  readonly slotContext = input<Readonly<Record<string, unknown>>>();
  private readonly slotRefs = contentChildren(UiSlot);
  protected readonly slots = slotMap(this.slotRefs, this.slotTemplates);

  private readonly article = viewChild.required<ElementRef<HTMLElement>>('article');
  readonly element = computed(() => this.article().nativeElement);

  protected readonly avatarComponent = UiAvatar;
  protected readonly textParts = computed(() => (this.parts() ?? []).filter(part => part.type === 'text'));
  protected readonly hasContent = computed(() => !!this.content() || this.textParts().length > 0 || !!this.slots()['content']);
  protected readonly hasLeading = computed(() => !!this.icon() || !!this.avatar() || !!this.slots()['leading']);

  protected readonly styles = componentTheme('chatMessage', theme, () => ({
    variant: this.variant(),
    color: this.color(),
    side: this.side(),
    leading: this.hasLeading(),
    actions: !!this.slots()['actions'],
    compact: this.compact(),
  }));
  protected readonly context = computed(() => ({
    id: this.id(), role: this.role(), parts: this.parts(), metadata: this.metadata(), ui: this.styles(), ...this.slotContext(),
  }));
  protected readonly avatarProps = computed(() => ({
    size: this.ui()?.['leadingAvatarSize'] || this.styles().leadingAvatarSize(),
    ...this.avatar(),
    'data-slot': 'leadingAvatar',
    'class': [this.avatar()?.class, this.styles().leadingAvatar({ class: this.ui()?.['leadingAvatar'] })],
  }));
}
