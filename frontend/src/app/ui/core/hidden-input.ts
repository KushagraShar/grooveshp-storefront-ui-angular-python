import { Directive } from '@angular/core';
import { UiVisuallyHidden } from './visually-hidden';

/**
 * The native input beside a control that is drawn as a button: it has the browser refuse to send a form without a required
 * answer. A control draws it when it has a name, and an empty name does without.
 */
@Directive({
  selector: 'input[uiHiddenInput]',
  hostDirectives: [UiVisuallyHidden],
  host: { 'aria-hidden': 'true', 'data-hidden': '', 'tabindex': '-1' },
})
export class UiHiddenInput {}
