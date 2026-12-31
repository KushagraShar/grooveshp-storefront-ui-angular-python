import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UiOverlayProvider } from '../overlay-provider/overlay-provider';
import { UiToaster } from '../toaster/toaster';
import type { ToasterProps } from '../toaster/toaster';

/** Stands around the whole application, and draws what is opened from code: toasts and overlays. */
@Component({
  selector: 'ui-app',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [UiOverlayProvider, UiToaster],
  host: { 'data-host': '' },
  template: `
    <ng-content />
    @let toaster = this.toaster();
    <ui-toaster
      [position]="toaster?.position"
      [duration]="toaster?.duration"
      [expand]="toaster?.expand"
      [progress]="toaster?.progress"
      [max]="toaster?.max"
      [rootClass]="toaster?.rootClass"
      [ui]="toaster?.ui"
    />
    <ui-overlay-provider />
  `,
})
export class UiApp {
  /** Where the toasts stand and how long they stay. */
  readonly toaster = input<ToasterProps>();
}
