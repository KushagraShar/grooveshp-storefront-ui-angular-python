import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { ChatMessageData } from '../../app/ui/chat-message/chat-message';
import { UiChatMessages } from '../../app/ui/chat-messages/chat-messages';
import { UiChatPalette } from '../../app/ui/chat-palette/chat-palette';
import type { ChatStatus } from '../../app/ui/chat-prompt-submit/chat-prompt-submit';
import { UiChatPromptSubmit } from '../../app/ui/chat-prompt-submit/chat-prompt-submit';
import { UiChatPrompt } from '../../app/ui/chat-prompt/chat-prompt';
import { UiChatShimmer } from '../../app/ui/chat-shimmer/chat-shimmer';
import { UiChatTool } from '../../app/ui/chat-tool/chat-tool';
import { UiSlot } from '../../app/ui/core/slot';
import { showGallery } from './harness';

const message = (id: string, role: 'user' | 'assistant', text: string): ChatMessageData => ({ id, role, parts: [{ type: 'text', text }] });
const WORDS = 'We have three oak chairs in stock. '.repeat(12);

/** A conversation as the store's assistant holds it. The answer to a question comes word by word. */
@Component({
  selector: 'gallery-chat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiChatMessages, UiChatPalette, UiChatPrompt, UiChatPromptSubmit, UiChatShimmer, UiChatTool, UiSlot],
  host: { 'data-host': '' },
  template: `
    <main class="p-6">
      <div class="h-[500px] w-[400px] rounded-lg ring ring-default">
        <ui-chat-palette rootClass="h-full">
          <ui-chat-messages [messages]="messages()" [status]="status()" [shouldAutoScroll]="true" [user]="{ variant: 'soft', side: 'right' }">
            <ng-template uiSlot="content" let-message="message">
              @if (message.role === 'assistant') {
                <ui-chat-tool icon="i-lucide-search" text="Searched the shop" suffix="oak" [streaming]="false" />
              }
              <p>{{ message.parts[0].text }}</p>
            </ng-template>
            <ng-template uiSlot="indicator"><ui-chat-shimmer text="Thinking…" /></ng-template>
          </ui-chat-messages>
          <ng-template uiSlot="prompt">
            <ui-chat-prompt [(modelValue)]="draft" [status]="status()" [rootAttrs]="{ maxlength: 200 }" (submitted)="ask()">
              <ui-chat-prompt-submit [status]="status()" (stop)="stop()" />
            </ui-chat-prompt>
          </ng-template>
        </ui-chat-palette>
      </div>
      <output id="log">{{ status() }} / {{ draft() }} / {{ messages().length }}</output>
    </main>
  `,
})
class ChatPage {
  protected readonly draft = signal('');
  protected readonly status = signal<ChatStatus>('ready');
  protected readonly messages = signal<ChatMessageData[]>(
    Array.from({ length: 6 }, (_, i) => message(`m${i}`, i % 2 ? 'assistant' : 'user', i % 2 ? WORDS : `Question ${i}`)),
  );
  private timer: ReturnType<typeof setInterval> | undefined;

  protected ask(): void {
    const id = `m${this.messages().length}`;
    this.messages.update(messages => [...messages, message(id, 'user', this.draft())]);
    this.draft.set('');
    this.status.set('submitted');
    setTimeout(() => this.answer(`${id}-answer`), 400);
  }

  protected stop(): void {
    clearInterval(this.timer);
    this.status.set('ready');
  }

  private answer(id: string): void {
    const words = WORDS.repeat(2).split(' ');
    let said = 0;
    this.status.set('streaming');
    this.messages.update(messages => [...messages, message(id, 'assistant', '')]);
    this.timer = setInterval(() => {
      said += 4;
      this.messages.update(messages => [...messages.slice(0, -1), message(id, 'assistant', words.slice(0, said).join(' '))]);
      if (said >= words.length) this.stop();
    }, 20);
  }
}

showGallery(ChatPage);
