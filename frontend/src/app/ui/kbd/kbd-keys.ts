/** What a key is drawn as, by its name. A name that is not here is drawn itself. */
export const KBD_KEYS: Readonly<Record<string, string | undefined>> = {
  win: '\u229E',
  command: '\u2318',
  shift: '\u21E7',
  control: '\u2303',
  option: '\u2325',
  enter: '\u21B5',
  delete: '\u2326',
  backspace: '\u232B',
  escape: 'Esc',
  tab: '\u21E5',
  capslock: '\u21EA',
  arrowup: '\u2191',
  arrowright: '\u2192',
  arrowdown: '\u2193',
  arrowleft: '\u2190',
  pageup: '\u21DE',
  pagedown: '\u21DF',
  home: '\u2196',
  end: '\u2198',
};

/** The keys that have another name on a Mac. */
export const PLATFORM_KEYS: Readonly<Record<string, { macos: string; other: string } | undefined>> = {
  meta: { macos: '\u2318', other: 'Ctrl' },
  ctrl: { macos: '\u2303', other: 'Ctrl' },
  alt: { macos: '\u2325', other: 'Alt' },
};

/** Whether the visitor's machine is a Mac. Only in a browser. */
export const isMac = (): boolean => /Macintosh;/.test(navigator.userAgent);
