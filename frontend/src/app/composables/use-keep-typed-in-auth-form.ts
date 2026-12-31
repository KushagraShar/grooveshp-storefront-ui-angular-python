import type { Signal } from '@angular/core';
import { reactiveState, watch } from '@core/reactivity';
import { useKeepTypedBeforeHydration } from './use-keep-typed-before-hydration';

/**
 * `useKeepTypedBeforeHydration` for `UiAuthForm`, which holds its
 * own state (`state`, public on the component) rather than one the page
 * passes in. `names` are its text fields; what was typed in them is put in
 * the form's state once the ref is set, which can be after the hydration
 * that read it. Call it in setup.
 */
export function useKeepTypedInAuthForm(
  form: Signal<{ state: object } | null | undefined>,
  names: readonly string[],
): void {
  const typed = reactiveState<Record<string, string>>(Object.fromEntries(names.map((name) => [name, ''])));
  useKeepTypedBeforeHydration(typed);

  watch([form, () => ({ ...typed })], () => {
    const instance = form();
    if (!instance) return;
    for (const [name, value] of Object.entries(typed)) {
      if (value) Reflect.set(instance.state, name, value);
    }
  });
}
