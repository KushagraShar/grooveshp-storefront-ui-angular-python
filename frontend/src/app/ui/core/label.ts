import { Directive } from '@angular/core';

/** The label of a control. A second quick press on it does not select its text. */
@Directive({ selector: 'label[uiLabel]', host: { '(mousedown)': 'keepUnselected($event)' } })
export class UiLabel {
  protected keepUnselected(event: MouseEvent): void {
    if (!event.defaultPrevented && event.detail > 1) event.preventDefault();
  }
}
