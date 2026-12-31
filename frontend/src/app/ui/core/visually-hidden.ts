import { Directive } from '@angular/core';

/** Hides an element from the eye and not from a screen reader. */
@Directive({
  selector: '[uiVisuallyHidden]',
  host: {
    style: `position: absolute; border: 0; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden;
      clip: rect(0, 0, 0, 0); clip-path: inset(50%); white-space: nowrap; word-wrap: normal; top: -1px; left: -1px`,
  },
})
export class UiVisuallyHidden {}
