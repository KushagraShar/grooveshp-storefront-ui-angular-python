import { signal } from '@angular/core';
import { useApp } from '@core/app-context';
import { nextRender, onDestroy } from '@core/lifecycle';
import { toValue, watch } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useToast } from '@ui/toast/use-toast';

/**
 * How long the typing rests before a code corrected while the refused one was
 * on its way is sent: longer than the gap between two keys of someone typing
 * over it.
 */
const SETTLE_MS = 1000;

/** What a code is typed in: a pin input has its boxes, a text input its one field. Nothing until it is drawn. */
export type CodeInput = () =>
  | { inputsRef: () => readonly HTMLInputElement[] }
  | { inputRef: () => HTMLInputElement | undefined }
  | undefined;

/**
 * The one way a code typed into pin boxes (`ui-pin-input`), or into a recovery
 * code's one field, is sent: every code page goes through it.
 *
 * - A code is sent only with all `length` characters in, one at a time:
 *   `submitting` lasts until `send` is done, the navigation after it included.
 *   With `sendWhenFilled` the last character sends it by itself.
 * - `send` resolves `true` for a wrong code (`isWrongCodeClientError`), never
 *   for a try allauth turned away without reading it. The boxes are then
 *   emptied and the cursor put back in the first one, so the next code is typed
 *   from the start: typing over a full box made a whole new code with every
 *   key, and allauth counts each try (three end a mailed code). `hasError` says
 *   so.
 * - A wrong `mailed` code is never sent again. An authenticator's code refused
 *   for being early is right seconds later, so it is.
 * - A code corrected while the wrong one was on its way is kept, and with
 *   `sendWhenFilled` sent once the typing rests (`SETTLE_MS`): sent at once,
 *   a half-typed one would spend a try.
 *
 * `forget` is for another code asked for on the same page, with nothing to do
 * with the ones refused before it.
 */
export function useCodeEntry(options: {
  input: CodeInput;
  /** What is typed. */
  value: () => string;
  /** Empties the input. */
  clear: () => void;
  length: MaybeSignal<number>;
  send: (code: string) => Promise<boolean>;
  sendWhenFilled: boolean;
  /** A code allauth mailed, good until it is used or expires. */
  mailed: boolean;
}) {
  const { t } = useApp().$i18n;
  const toast = useToast();

  const submitting = signal(false);
  const hasError = signal(false);
  const wrong = new Set<string>();
  // Set while a corrected code waits for the typing to rest.
  let settling: ReturnType<typeof setTimeout> | undefined;
  // Set once the page is left: an answer that arrives after it sends nothing.
  let left = false;

  function stopSettling(): void {
    clearTimeout(settling);
    settling = undefined;
  }

  function settle(): void {
    stopSettling();
    settling = setTimeout(() => {
      settling = undefined;
      submit();
    }, SETTLE_MS);
  }

  async function startOver(): Promise<void> {
    options.clear();
    await nextRender();
    const input = options.input();
    const first = input && ('inputsRef' in input ? input.inputsRef()[0] : input.inputRef());
    first?.focus();
  }

  async function submit(): Promise<void> {
    const code = options.value();
    if (submitting() || code.length !== toValue(options.length)) return;
    stopSettling();
    if (wrong.has(code)) {
      hasError.set(true);
      toast.add({ title: t('validation.api.incorrect_code'), color: 'error' });
      await startOver();
      return;
    }

    submitting.set(true);
    hasError.set(false);
    let wasWrong: boolean;
    try {
      wasWrong = await options.send(code);
    } finally {
      submitting.set(false);
    }
    if (!wasWrong || left) return;

    if (options.mailed) wrong.add(code);
    hasError.set(true);
    if (options.value() === code) await startOver();
    else if (options.sendWhenFilled) settle();
  }

  function forget(): void {
    stopSettling();
    wrong.clear();
    hasError.set(false);
    options.clear();
  }

  if (options.sendWhenFilled) {
    watch(options.value, (code) => {
      // What changes while a code is on its way is seen to when it is answered.
      if (submitting()) return;
      if (settling !== undefined) settle();
      else if (code.length === toValue(options.length)) submit();
    });
  }
  onDestroy(() => {
    left = true;
    stopSettling();
  });

  return { submitting, hasError, submit, forget };
}
