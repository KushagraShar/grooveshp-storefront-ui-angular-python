import { NgComponentOutlet } from '@angular/common';
import { Component, ErrorHandler, InjectionToken, inject, provideEnvironmentInitializer } from '@angular/core';
import type { EnvironmentProviders, Provider, Type } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { AppConfig } from '@core/app-config';
import { registerAppInjector } from '@core/injector';
import { keepVoidHostsMarked } from '@core/void-hosts';

const PAGE = new InjectionToken<Type<unknown>>('gallery page');
const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/** The colour scales, which a real page receives with its store's theme. */
function colorScales(colors: Record<string, string>): string {
  const names = Object.keys(colors);
  const scale = (name: string) => {
    const source = colors[name] === 'neutral' ? 'old-neutral' : colors[name];
    return SHADES.map(shade => `--ui-color-${name}-${shade}:var(--color-${source}-${shade});`).join('');
  };
  const main = (shade: number) => names.filter(name => name !== 'neutral').map(name => `--ui-${name}:var(--ui-color-${name}-${shade});`).join('');
  return `@layer theme{:root{${names.map(scale).join('')}}:root,.light{${main(500)}}.dark{${main(400)}}}`;
}

@Component({ selector: 'gallery-empty', template: '' })
class EmptyPage {}

@Component({ selector: 'gallery-root', imports: [NgComponentOutlet], host: { 'data-host': '' }, template: `<ng-container [ngComponentOutlet]="page" />` })
class GalleryRoot {
  protected readonly page = inject(PAGE);

  constructor() {
    const { documentElement: root, head } = document;
    const style = document.createElement('style');
    style.textContent = colorScales(inject(AppConfig).ui.colors);
    head.append(style);
    const query = new URLSearchParams(location.search);
    root.classList.add(query.has('dark') ? 'dark' : 'light');
    if (query.has('design')) root.dataset['design'] = query.get('design')!;
  }
}

/**
 * Shows a gallery page: call it at the end of the page's own file, which is the entry point of its build.
 * `?dark` shows it dark, `?design=volt` in that design, and an address under `/en/` in English.
 */
export function showGallery(page: Type<unknown>, providers: (Provider | EnvironmentProviders)[] = []): void {
  keepVoidHostsMarked();
  void bootstrapApplication(GalleryRoot, {
    providers: [
      provideRouter([{ path: '**', component: EmptyPage }]),
      provideEnvironmentInitializer(registerAppInjector),
      { provide: PAGE, useValue: page },
      { provide: ErrorHandler, useValue: { handleError: (error: unknown) => console.error('[gallery]', error) } },
      ...providers,
    ],
  });
}
