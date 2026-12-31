import { toValue } from '@core/reactivity';
import type { MaybeSignal } from '@core/reactivity';
import { useEventListener } from '@core/browser';

export interface Shortcut {
  handler: (event: KeyboardEvent) => unknown;
  /** Also while typing: in any field, or in the one of this name. */
  usingInput?: boolean | string;
}
/** By key, after what is held with it: `meta_shift_z`. `meta` is Ctrl everywhere but on a Mac. */
export type Shortcuts = Readonly<Record<string, Shortcut | Shortcut['handler'] | null | undefined | false>>;

const HELD = ['meta', 'command', 'ctrl', 'shift', 'alt', 'option'];
/** Keys whose meaning does not already hold whether Shift is down, as `?` does. */
const SHIFTABLE = /^(?:[a-z]|arrow(?:left|right|up|down)|tab|escape|enter|backspace)$/;

const isMac = () => /Macintosh/.test(navigator.userAgent);

/** The physical key, which Alt leaves as it is where it changes the character. */
const codeOf = (key: string) => (/^[a-z]$/.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : key.startsWith('arrow') ? `Arrow${key.charAt(5).toUpperCase()}${key.slice(6)}` : key);

function fits(keys: string, event: KeyboardEvent): boolean {
  const parts = keys.toLowerCase().split('_');
  const key = parts.filter(part => !HELD.includes(part)).join('_');
  const holds = (...names: string[]) => names.some(name => parts.includes(name));
  const wantsMeta = holds('meta', 'command');
  const wantsControl = holds('ctrl') || (wantsMeta && !isMac());
  const wantsAlt = holds('alt', 'option');
  const isKey = wantsAlt && event.altKey ? event.code === codeOf(key) : event.key.toLowerCase() === key;
  const minds = SHIFTABLE.test(key) || holds('shift') || (event.shiftKey && (event.metaKey || event.ctrlKey));
  return isKey && event.metaKey === (wantsMeta && isMac()) && event.ctrlKey === wantsControl && event.altKey === wantsAlt
    && (!minds || event.shiftKey === holds('shift'));
}

/** The name of the field somebody types in, `true` for one without a name. */
function fieldInUse(): string | boolean {
  const active = document.activeElement as HTMLInputElement | null;
  const isField = active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA' || /^(?:true|plaintext-only)$/.test(active?.contentEditable ?? '');
  return isField && (active?.name || true);
}

/** Runs what a key does, from anywhere on the page while the component is there. */
export function defineShortcuts(shortcuts: MaybeSignal<Shortcuts>): void {
  useEventListener('keydown', (event: KeyboardEvent) => {
    // A browser that fills in a form sends an event without a key.
    if (!event.key) return;
    const found = Object.entries(toValue(shortcuts)).find(([keys, shortcut]) => shortcut && fits(keys, event))?.[1];
    if (!found) return;
    const { handler, usingInput = false } = typeof found === 'function' ? { handler: found } : found;
    const field = fieldInUse();
    if (typeof usingInput === 'string' ? field !== usingInput : !usingInput && field) return;
    event.preventDefault();
    handler(event);
  });
}
