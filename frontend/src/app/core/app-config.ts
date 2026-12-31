import { Injectable, signal } from '@angular/core';
import { defu } from 'defu';
import { injectApp } from './injector';
import { UI_CONFIG } from '../ui.config';

/** A component theme as the design layer writes it: slots, variants, compound variants, default variants. */
export type UiTheme = Record<string, unknown>;

export interface UiConfig {
  colors: Record<string, string>;
  icons: Record<string, string>;
  [component: string]: unknown;
}

/** The look every UI component reads: the base theme of `ui.config.ts`, with the store's design laid over it at start. */
@Injectable({ providedIn: 'root' })
export class AppConfig {
  private readonly uiConfig = signal<UiConfig>(UI_CONFIG);

  get ui(): UiConfig {
    return this.uiConfig();
  }

  set ui(value: UiConfig) {
    this.uiConfig.set(value);
  }
}

export const useAppConfig = (): AppConfig => injectApp(AppConfig);

/** Lays `changes` over the look of the UI components. */
export function updateAppConfig({ ui }: { ui: Record<string, unknown> }): void {
  const config = useAppConfig();
  config.ui = defu(ui, config.ui) as UiConfig;
}
