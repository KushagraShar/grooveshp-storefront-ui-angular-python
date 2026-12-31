import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiChatShimmer } from '../chat-shimmer/chat-shimmer';
import { UiAttrs } from '../core/attrs';
import type { RootAttrs } from '../core/attrs';
import { componentTheme, orDefault } from '../core/theme';
import type { UiOverrides } from '../core/theme';
import type { ClassValue } from '../core/tv';
import { UiIcon } from '../icon/icon';
import theme from '../theme/chat-tool';

/**
 * A step an assistant takes for its answer, on one line: what it is, whether it is running, and whether it failed.
 *
 * It is drawn as a button that does nothing: the library's own opens to show the step's result, which the storefront's
 * assistants never give it.
 */
@Component({
  selector: 'ui-chat-tool',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiAttrs, UiChatShimmer, UiIcon],
  host: { 'data-host': '' },
  template: `
    <div data-slot="root" data-state="closed" [class]="styles().root({ class: [ui()?.['root'], rootClass()] })" [uiAttrs]="rootAttrs()">
      <button type="button" disabled data-slot="trigger" data-state="closed" [class]="styles().trigger({ class: ui()?.['trigger'] })">
        @if (shownIcon(); as name) {
          <span data-slot="leading" [class]="styles().leading({ class: ui()?.['leading'] })">
            <ui-icon [name]="name" [rootClass]="styles().leadingIcon({ class: ui()?.['leadingIcon'], alone: true })" [rootAttrs]="{ 'data-slot': 'leadingIcon' }" />
          </span>
        }
        <span data-slot="label" [class]="styles().label({ class: ui()?.['label'] })">
          @if (streaming() && text()) {
            <ui-chat-shimmer [text]="text()" />
          } @else {
            {{ text() }}
          }
          @if (suffix()) {
            <span data-slot="suffix" [class]="styles().suffix({ class: ui()?.['suffix'] })">{{ suffix() }}</span>
          }
        </span>
      </button>
    </div>
  `,
})
export class UiChatTool {
  private readonly icons = useAppConfig().ui.icons;

  readonly text = input<string>();
  /** Said after the text, more quietly. */
  readonly suffix = input<string>();
  readonly icon = input<string>();
  /** Shows a spinner in place of the icon. */
  readonly loading = input(false, { transform: orDefault(false) });
  readonly loadingIcon = input<string>();
  readonly error = input(false, { transform: orDefault(false) });
  readonly errorIcon = input<string>();
  /** Lets a light pass over the text. */
  readonly streaming = input<boolean>();
  readonly variant = input('inline', { transform: orDefault('inline') });
  readonly ui = input<UiOverrides>();
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly styles = componentTheme('chatTool', theme, () => ({
    variant: this.variant(),
    chevron: 'trailing',
    loading: this.loading(),
    error: this.error() && !this.loading(),
  }));
  protected readonly shownIcon = computed(() => {
    if (this.loading()) return this.loadingIcon() || this.icons['loading'];
    return this.error() ? this.errorIcon() || this.icons['error'] : this.icon();
  });
}
