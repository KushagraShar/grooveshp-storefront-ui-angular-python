import { Component, input } from '@angular/core';
import { UiContainer } from '@ui/container/container';
import type { RootAttrs } from '@ui/core/attrs';
import { cx } from '@ui/core/tv';
import type { ClassValue } from '@ui/core/tv';

@Component({
  selector: 'app-webside-account-area-page-wrapper',
  imports: [UiContainer],
  host: { 'data-host': '' },
  templateUrl: './wrapper.html',
})
export class WebsideAccountAreaPageWrapper {
  readonly rootClass = input<ClassValue>();
  readonly rootAttrs = input<RootAttrs>();

  protected readonly cx = cx;
}
