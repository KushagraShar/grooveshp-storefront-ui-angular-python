import { Injectable, signal } from '@angular/core';
import type { WritableSignal } from '@angular/core';
import { useApp } from './app-context';
import { refreshNuxtData } from './async-data';
import { injectApp } from './injector';
import { watch, writableComputed } from './reactivity';
import { useRoute, useRouter } from './routing/router';

export interface PreviewState {
  token?: string;
  [key: string]: unknown;
}

export interface PreviewModeOptions {
  /** Whether the visitor sees the page as a preview. By default its address says so: `?preview=true`. */
  shouldEnable?: (state: PreviewState) => boolean;
  /** What requests send along. By default the token of the address. */
  getState?: (state: PreviewState) => PreviewState;
  onEnable?: () => void;
  onDisable?: () => void;
}

export interface PreviewMode {
  enabled: WritableSignal<boolean>;
  state: PreviewState;
}

@Injectable({ providedIn: 'root' })
class Preview {
  readonly enabled = signal(false);
  readonly state: PreviewState = {};
  /** What a page sets up is set up once. */
  mode: PreviewMode | undefined;
  stop: (() => void) | undefined;
}

/** Shows staff what is not published yet: while on, every answer is asked for again, and again with each page. */
export function usePreviewMode(options: PreviewModeOptions = {}): PreviewMode {
  const preview = injectApp(Preview);
  if (preview.mode) return preview.mode;
  const app = useApp();
  const route = useRoute();
  const router = useRouter();
  const { state } = preview;
  const byAddress = () => route.query['preview'] === 'true';
  const tokenOfAddress = () => ({ ...state, token: state.token ?? [route.query['token']].flat()[0] ?? undefined });
  if ((options.shouldEnable ?? byAddress)(state)) preview.enabled.set(true);

  const change = (enabled: boolean) => {
    if (enabled) {
      Object.assign(state, (options.getState ?? tokenOfAddress)(state));
      if (preview.stop) return;
      (options.onEnable ?? (() => void app.runWithContext(() => refreshNuxtData())))();
      preview.stop = options.onDisable ?? router.afterEach(() => void app.runWithContext(() => refreshNuxtData()));
    }
    else {
      preview.stop?.();
      preview.stop = undefined;
    }
  };
  app.runWithContext(() => watch(preview.enabled, change, { immediate: true }));
  preview.mode = { enabled: writableComputed({ get: preview.enabled, set: value => preview.enabled.set(value) }), state };
  return preview.mode;
}
