import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiButton } from '../button/button';
import type { RootAttrs } from '../core/attrs';
import { useLocale } from '../core/locale';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/chat-prompt-submit';

/** Where the conversation is: ready for a message, one was sent, the answer is coming in, or something went wrong. */
export type ChatStatus = 'ready' | 'submitted' | 'streaming' | 'error';

/** The button of a `ui-chat-prompt`: it sends the message, stops the answer on its way, or asks for it again. */
@Component({
  selector: 'ui-chat-prompt-submit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiButton],
  host: { 'data-host': '' },
  template: `
    <ui-button
      [icon]="look().icon"
      [color]="look().color"
      [variant]="look().variant"
      [type]="status() === 'ready' ? 'submit' : 'button'"
      [disabled]="status() === 'ready' && disabled()"
      [rootClass]="styles().base({ class: [ui()?.['base'], rootClass()] })"
      [rootAttrs]="{ 'aria-label': look().label, ...rootAttrs() }"
      (click)="onClick($event)"
    />
  `,
})
export class UiChatPromptSubmit {
  private readonly icons = useAppConfig().ui.icons;
  private readonly t = useLocale().t;

  readonly status = input<ChatStatus, ChatStatus | undefined>('ready', { transform: orDefault<ChatStatus>('ready') });
  /** Of the button that sends. */
  readonly color = input<string>();
  /** Of the button that sends. */
  readonly variant = input<string>();
  /** Keeps from sending. An answer on its way can always be stopped. */
  readonly disabled = input<boolean>();
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  readonly stop = output<Event>();
  readonly reload = output<Event>();

  protected readonly styles = componentTheme('chatPromptSubmit', theme, () => ({}));
  protected readonly look = computed(() => {
    const { icons, t } = this;
    switch (this.status()) {
      case 'ready': return { icon: icons['arrowUp'], color: this.color(), variant: this.variant(), label: t('chatPromptSubmit.label') };
      case 'error': return { icon: icons['reload'], color: 'error', variant: 'soft', label: t('chatPromptSubmit.reload') };
      default: return { icon: icons['stop'], color: 'neutral', variant: 'subtle', label: t('chatPromptSubmit.stop') };
    }
  });

  protected onClick(event: Event): void {
    if (this.status() === 'error') this.reload.emit(event);
    else if (this.status() !== 'ready') this.stop.emit(event);
  }
}
