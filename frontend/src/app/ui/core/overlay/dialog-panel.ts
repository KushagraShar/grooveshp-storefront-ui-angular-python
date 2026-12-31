import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { useAppConfig } from '@core/app-config';
import { UiButton } from '../../button/button';
import { UiDynamic } from '../dynamic';
import type { ComponentProps } from '../dynamic';
import type { SlotMap } from '../slot';
import type { UiOverrides } from '../theme';
import type { SlotClass } from '../tv';
import { UiDialogContent } from './dialog';
import type { Dialog } from './dialog';
import { UiDialogNames } from './dialog-names';

/** The closing button of a dialog, or `undefined` for one without: `close` says whether it has one, or gives it props of its own. */
export function closeButton(dialog: Dialog, close: boolean | ComponentProps | undefined, props: ComponentProps): ComponentProps | undefined {
  if (!close) return undefined;
  const own = close === true ? {} : close;
  return {
    'color': 'neutral',
    'variant': 'ghost',
    ...props,
    ...own,
    'data-slot': 'close',
    'class': [own['class'], props['class']],
    'onClick': (event: Event) => {
      (own['onClick'] as ((event: Event) => void) | undefined)?.(event);
      dialog.close();
    },
  };
}

type PanelStyles = Record<'header' | 'wrapper' | 'title' | 'description' | 'close' | 'body' | 'footer', SlotClass>;

/** The panel of a modal or a slideover: its title, description and closing button over its body and its foot. */
@Component({
  selector: '[uiDialogPanel]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, UiDialogNames, UiDynamic],
  hostDirectives: [{ directive: UiDialogContent, inputs: ['uiDialogContent: uiDialogPanel'] }],
  templateUrl: './dialog-panel.html',
})
export class UiDialogPanel {
  private readonly config = useAppConfig();
  protected readonly UiButton = UiButton;

  readonly dialog = input.required<Dialog>({ alias: 'uiDialogPanel' });
  readonly slots = input.required<SlotMap>();
  readonly styles = input.required<PanelStyles>();
  readonly ui = input<UiOverrides>();
  readonly title = input<string>();
  readonly description = input<string>();
  /** The closing button: whether it has one, or props of its own. */
  readonly close = input<boolean | ComponentProps>();
  readonly closeLabel = input.required<string>();
  /** Whether the body is drawn when there is nothing for it: it takes the room between the title and the foot. */
  readonly keepsBody = input(false);

  protected readonly hasTitle = computed(() => !!this.title() || !!this.slots()['title']);
  protected readonly hasDescription = computed(() => !!this.description() || !!this.slots()['description']);
  protected readonly closeProps = computed(() => closeButton(this.dialog(), this.close(), {
    'icon': this.config.ui.icons['close'],
    'aria-label': this.closeLabel(),
    'class': this.styles().close({ class: this.ui()?.['close'] }),
  }));
}
