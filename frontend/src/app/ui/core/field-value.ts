import { Directive, ElementRef, PLATFORM_ID, Renderer2, effect, inject, input } from '@angular/core';
import { isPlatformServer } from '@angular/common';

/**
 * The text in an input or a textarea. It is written only when it differs from what is there: a write of the same text
 * would end an unfinished composition (IME) and the browser's mark of a filled-in field.
 */
@Directive({ selector: 'input[uiFieldValue], textarea[uiFieldValue]' })
export class UiFieldValue {
  readonly value = input.required<unknown>({ alias: 'uiFieldValue' });

  constructor() {
    const element = inject<ElementRef<HTMLInputElement | HTMLTextAreaElement>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);
    const onServer = isPlatformServer(inject(PLATFORM_ID));

    effect(() => {
      const value = this.value();
      const text = value === null || value === undefined ? '' : String(value);
      if (!onServer) {
        if (element.value !== text) element.value = text;
      }
      else if (element.localName === 'textarea') renderer.setProperty(element, 'textContent', text);
      else if (text) renderer.setAttribute(element, 'value', text);
    });
  }
}
