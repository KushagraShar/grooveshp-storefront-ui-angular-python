import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { destr } from 'destr';
import { injectApp } from './injector';
import { isServer } from './platform';
import { writableComputed } from './reactivity';
import { useRequestHeader } from './request';

export interface CookieOptions<T> {
  default?: () => T;
  /** Seconds. */
  maxAge?: number;
  expires?: Date | (() => Date);
  path?: string;
  domain?: string;
  sameSite?: 'lax' | 'strict' | 'none' | boolean;
  secure?: boolean;
  /** Read only: a write is refused by the types, and ignored. */
  readonly?: boolean;
  encode?: (value: T) => string;
  decode?: (text: string) => T;
}

const encodeValue = (value: unknown) => encodeURIComponent(typeof value === 'string' ? value : JSON.stringify(value));
const decodeValue = (text: string): unknown => {
  try { return destr(decodeURIComponent(text)); }
  catch { return text; }
};

function serialise(name: string, text: string, options: CookieOptions<never>): string {
  const expires = typeof options.expires === 'function' ? options.expires() : options.expires;
  const sameSite = options.sameSite === true ? 'strict' : options.sameSite;
  return [
    `${name}=${text}`,
    options.maxAge !== undefined && `Max-Age=${Math.floor(options.maxAge)}`,
    options.domain && `Domain=${options.domain}`,
    `Path=${options.path ?? '/'}`,
    expires && `Expires=${expires.toUTCString()}`,
    options.secure && 'Secure',
    sameSite && `SameSite=${sameSite[0]!.toUpperCase()}${sameSite.slice(1)}`,
  ].filter(Boolean).join('; ');
}

/** One signal per cookie for the whole application, kept in step with the browser's other tabs. */
@Injectable({ providedIn: 'root' })
export class CookieJar {
  private readonly document = inject(DOCUMENT);
  private readonly texts = new Map<string, WritableSignal<string | undefined>>();
  private readonly fromRequest = isServer ? (useRequestHeader('cookie') ?? '') : '';

  constructor() {
    if (isServer) return;
    const others = 'BroadcastChannel' in window ? new BroadcastChannel('cookies') : undefined;
    others?.addEventListener('message', ({ data }: MessageEvent<string>) => this.reread(data));
    this.announce = name => others?.postMessage(name);
    // Also cookies set by a server's answer or by other scripts, where the browser tells of them.
    (window as { cookieStore?: EventTarget }).cookieStore?.addEventListener('change', (event) => {
      const { changed, deleted } = event as Event & Record<'changed' | 'deleted', { name: string }[]>;
      for (const { name } of [...changed, ...deleted]) this.reread(name);
    });
  }

  private announce: (name: string) => void = () => {};

  private read(name: string): string | undefined {
    const all = isServer ? this.fromRequest : this.document.cookie;
    for (const pair of all.split(/; */)) {
      const at = pair.indexOf('=');
      if (at > 0 && pair.slice(0, at).trim() === name) return pair.slice(at + 1).replace(/^"(.*)"$/, '$1');
    }
    return undefined;
  }

  private reread(name: string): void {
    this.texts.get(name)?.set(this.read(name));
  }

  text(name: string): WritableSignal<string | undefined> {
    let text = this.texts.get(name);
    if (text) this.reread(name);
    else this.texts.set(name, text = signal(this.read(name)));
    return text;
  }

  write(name: string, text: string | undefined, options: CookieOptions<never>): void {
    this.text(name).set(text);
    if (isServer) return;
    this.document.cookie = text === undefined ? serialise(name, '', { ...options, expires: undefined, maxAge: 0 }) : serialise(name, text, options);
    this.announce(name);
  }
}

/** A cookie as a signal: writing it writes the cookie, `undefined` or `null` deletes it. */
export function useCookie<T = string | null | undefined>(name: string, options: CookieOptions<T> = {}): WritableSignal<T> {
  const jar = injectApp(CookieJar);
  const text = jar.text(name);
  const decode = options.decode ?? (decodeValue as (text: string) => T);
  const encode = options.encode ?? encodeValue;
  return writableComputed<T>({
    get: () => {
      const written = text();
      return written === undefined ? options.default?.() as T : decode(written);
    },
    set: (value) => {
      if (!options.readonly) jar.write(name, value === undefined || value === null ? undefined : encode(value), options as unknown as CookieOptions<never>);
    },
  });
}
