import { DOCUMENT, Injectable, computed, inject, signal } from '@angular/core';
import type { Signal, WritableSignal } from '@angular/core';
import { CookieJar } from './cookie';
import { injectApp } from './injector';
import { isClient } from './platform';
import { watch, writableComputed } from './reactivity';
import { STOREFRONT_CONTEXT } from './storefront-context';

export type ColorScheme = 'light' | 'dark';
export type ColorPreference = ColorScheme | 'system';

const COOKIE = 'nuxt-color-mode';
const A_YEAR = 60 * 60 * 24 * 365;

/**
 * Light or dark: what the visitor chose, else what their system asks for. A cookie keeps the choice, `system` included, for
 * a year from the last visit. The class on `<html>` is set before anything is
 * drawn by the script of `src/index.html`; from then on it follows this.
 */
@Injectable({ providedIn: 'root' })
export class ColorMode {
  private readonly jar = inject(CookieJar);
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly chosen = signal<ColorPreference>(this.known(inject(STOREFRONT_CONTEXT).colorMode));
  private readonly systemDark = signal(isClient && window.matchMedia('(prefers-color-scheme: dark)').matches);

  /** What the visitor chose. */
  readonly preference: WritableSignal<ColorPreference> = writableComputed({
    get: () => this.chosen(),
    set: (value) => {
      this.chosen.set(value);
      this.keep(value);
    },
  });
  /** What the page shows. The server does not know the visitor's system and says `system`. */
  readonly value: Signal<ColorPreference> = computed(() => {
    const chosen = this.chosen();
    if (chosen !== 'system') return chosen;
    if (!isClient) return 'system';
    return this.systemDark() ? 'dark' : 'light';
  });

  constructor() {
    if (!isClient) return;
    // A page from the shared cache does not know the visitor's choice.
    const own = this.jar.text(COOKIE)();
    if (own) this.chosen.set(this.known(own));
    this.keep(this.chosen());
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => this.systemDark.set(event.matches));
    watch(this.value, value => this.show(value), { immediate: true });
  }

  private keep(value: ColorPreference): void {
    this.jar.write(COOKIE, value, { maxAge: A_YEAR, path: '/', sameSite: 'lax', secure: true });
  }

  private show(value: ColorPreference): void {
    if (this.root.classList.contains(value)) return;
    // Every colour would fade to its new value, each at its own pace.
    const still = document.createElement('style');
    still.textContent = '*,*::before,*::after{transition:none!important}';
    document.head.append(still);
    this.root.classList.remove('light', 'dark');
    this.root.classList.add(value);
    void window.getComputedStyle(document.body).opacity;
    setTimeout(() => still.remove(), 1);
  }

  private known(value: string): ColorPreference {
    return value === 'light' || value === 'dark' ? value : 'system';
  }
}

export const useColorMode = (): ColorMode => injectApp(ColorMode);
