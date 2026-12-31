import { ElementRef, inject } from '@angular/core';
import { onBeforeMount } from '@core/lifecycle';
import { onHydrated } from './on-hydrated';

/** The field types a visitor types text into. */
const TYPED_FIELDS = new Set([
  'text',
  'email',
  'search',
  'tel',
  'url',
  'number',
  'password',
  'textarea',
  'date',
  'time',
]);

/**
 * Keeps what a visitor typed into a server-rendered text field before the
 * component drawing it answers to them.
 *
 * A page is live HTML until its scripts have run and what its components wait
 * for is there, and a visitor can type into its fields, or their browser fill
 * them. The first drawing writes the model's value into every field, so what
 * was typed would be gone and would never reach the model.
 *
 * So, just before the component draws over the server's markup
 * (`onBeforeMount`), every text field inside it whose `name` is a key of
 * `state` and whose value differs from the one the server rendered is read; as
 * soon as it is live (`onHydrated`, before anything more can be typed) those
 * values are written into `state`, which draws them back. A component first
 * drawn in the browser has nothing of the server's inside it and keeps nothing.
 *
 * A pin input (`UiPinInput` with a `name`) is bound to an array in `state`,
 * one character per box: what was typed in its boxes, all in the first one
 * included (an autofilled code), is spread over them. What was typed in a
 * number input (`UiInputNumber`) is put back in it and committed there, so
 * the input reads it as it reads any typing: by its own locale's grouping and
 * decimal marks, within its limits.
 *
 * Call it in setup before any `await`, with the reactive object the
 * form's inputs are bound to. `onKept` is told what was kept, by field name, as
 * soon as it is in `state`, for a form that acts on a field's `change`: the
 * browser fired that one before anything listened, and it does not come again.
 * It can run before the component has mounted, so it uses no element of its template.
 */
export function useKeepTypedBeforeHydration(
  state: Record<string, unknown>,
  onKept?: (kept: Readonly<Record<string, string>>) => void,
): void {
  const root = inject<ElementRef<Element>>(ElementRef).nativeElement;
  let typed: Array<[string, string | string[]]> = [];
  const typedNumbers: Array<[HTMLInputElement, string]> = [];

  onBeforeMount(() => {
    typed = [...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[name], textarea[name]')]
      .filter((field) => field.name in state)
      .flatMap((field): Array<[string, string | string[]]> => {
        // Pin and number inputs name a hidden field: what is typed goes in
        // the fields beside it.
        // A date field's segments are spin buttons too, but not inputs.
        const spinner = [...field.parentElement!.children].find(
          (child): child is HTMLInputElement =>
            child instanceof HTMLInputElement && child.getAttribute('role') === 'spinbutton',
        );
        if (spinner) {
          if (spinner.value && spinner.value !== spinner.defaultValue) typedNumbers.push([spinner, spinner.value]);
          return [];
        }
        if (Array.isArray(state[field.name])) {
          const boxes = [...field.parentElement!.querySelectorAll<HTMLInputElement>('input:not([name])')];
          const characters = [...boxes.map((box) => box.value).join('')].slice(0, boxes.length);
          return characters.length ? [[field.name, characters]] : [];
        }
        return TYPED_FIELDS.has(field.type) && field.value !== field.defaultValue ? [[field.name, field.value]] : [];
      });
  });

  onHydrated(() => {
    for (const [name, value] of typed) state[name] = value;
    // Hydration drew the model's text over what was typed: put it back and
    // commit it as Enter does, which the input parses with its own locale.
    for (const [input, value] of typedNumbers) {
      input.value = value;
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    }
    const texts = typed.filter((entry): entry is [string, string] => typeof entry[1] === 'string');
    if (texts.length) onKept?.(Object.fromEntries(texts));
  });
}
