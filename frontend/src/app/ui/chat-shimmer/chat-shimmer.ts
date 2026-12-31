import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import theme from '../theme/chat-shimmer';

/** Text that a light passes over, for what is being worked on. */
@Component({
  selector: 'ui-chat-shimmer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs],
  host: { 'data-host': '' },
  template: `<span
    data-slot="base"
    [class]="classes()"
    [style.--spread]="text().length * spread() + 'px'"
    [style.--duration]="duration() + 's'"
    [uiAttrs]="rootAttrs()"
  >{{ text() }}</span>`,
})
export class UiChatShimmer {
  readonly text = input('', { transform: orDefault('') });
  /** Seconds the light takes to pass. */
  readonly duration = input(2, { transform: orDefault(2) });
  /** How wide the light is, in pixels for each letter of the text. */
  readonly spread = input(2, { transform: orDefault(2) });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  private readonly styles = componentTheme('chatShimmer', theme, () => ({}));
  protected readonly classes = computed(() => this.styles().base({ class: [this.ui()?.['base'], this.rootClass()] }));
}
