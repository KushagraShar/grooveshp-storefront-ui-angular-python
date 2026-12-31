import { DestroyRef, inject, signal } from '@angular/core';
import type { Signal } from '@angular/core';
import { useScript as registerScript } from 'unhead/scripts';
import type { UseScriptInput, UseScriptOptions, UseScriptStatus } from 'unhead/scripts';
import { onAppReady } from '../app-context';
import { injectHead } from '../head';
import { isInInjectionContext } from '../injector';
import { isServer } from '../platform';
import { watch } from '../reactivity';

/**
 * When a script starts to load: once the page is ready and idle (the default), when a promise resolves, or never by itself.
 *
 * Everyone who asks for the same script gets the same one, and each call arms its own trigger. So one that must wait for
 * the visitor's consent is `'manual'` wherever else it is used.
 */
export type ScriptTrigger = 'onNuxtReady' | 'manual' | Promise<unknown>;

/** What the calls through `proxy` end up at. It is typed by whoever knows the vendor's script. */
export type ScriptApi = Record<string, unknown>;

/** The attributes of the `<script>`. One that is `false` is left out, also where scripts of others get it by default. */
export type ScriptInput = Omit<Exclude<UseScriptInput, string>, 'crossorigin' | 'referrerpolicy'> & {
  src: string;
  /** Tells apart scripts whose address differs from store to store. */
  key?: string;
  crossorigin?: '' | 'anonymous' | 'use-credentials' | false;
  referrerpolicy?: ReferrerPolicy | false;
};

export interface ScriptOptions<Api extends object> {
  trigger?: ScriptTrigger;
  /** Finds the script's own API in the page. */
  use?: () => Api | undefined | null;
  /** Runs once, before anything of the script is in the page. */
  beforeInit?: () => void;
  /** A `<link>` that readies the connection or the file ahead of the trigger; none with `false`. */
  warmupStrategy?: false | 'preload' | 'preconnect' | 'dns-prefetch';
}

export interface Script<Api extends object> {
  status: Signal<UseScriptStatus>;
  /** The script's API once it has loaded. */
  readonly instance: Api | null;
  /** The script's API as if it were there already: a call made too early is made again once it has loaded. */
  proxy: Api;
  /** Loads the script now, whatever its trigger. */
  load: () => Promise<Api | false>;
  /** Runs `callback` once the script has loaded, unless the component that asked is gone by then. */
  onLoaded: (callback: (api: Api) => void) => void;
}

const known = new WeakMap<object, Script<object>>();

/** A third party's script, loaded in the browser only. */
export function useScript<Api extends object = ScriptApi>(input: ScriptInput, options: ScriptOptions<Api> = {}): Script<Api> {
  const { trigger = 'onNuxtReady', use } = options;
  const head = injectHead();
  const registered = registerScript(head, input as UseScriptInput, {
    beforeInit: options.beforeInit,
    // On the server there is no page to find it in.
    use: (use && isServer ? () => undefined : use) as UseScriptOptions['use'],
    trigger: (trigger === 'onNuxtReady' ? onAppReady : trigger) as UseScriptOptions['trigger'],
    warmupStrategy: options.warmupStrategy ?? (trigger === 'onNuxtReady' ? 'preload' : undefined),
  });
  const existing = known.get(registered);
  if (existing) return existing as Script<Api>;

  const status = signal<UseScriptStatus>(registered.status);
  head.hooks?.hook('script:updated', ({ script }) => {
    if (script === registered) status.set(script.status);
  });
  const script: Script<Api> = {
    status: status.asReadonly(),
    get instance() { return registered.instance as Api | null; },
    proxy: registered.proxy as Api,
    load: () => registered.load() as Promise<Api | false>,
    onLoaded: (callback) => {
      const forget = registered.onLoaded(api => callback(api as Api)) as (() => void) | undefined;
      if (isInInjectionContext()) inject(DestroyRef).onDestroy(() => forget?.());
    },
  };
  known.set(registered, script);
  return script;
}

export interface ConsentTriggerOptions {
  /** Whether the visitor allows it. */
  consent: Signal<boolean>;
  /** What else to wait for, from the moment consent is given. */
  postConsentTrigger?: 'onNuxtReady' | (() => Promise<unknown>);
}

/** Resolves once the visitor has given consent: the trigger of a script that may not load before that. */
export function useScriptTriggerConsent({ consent, postConsentTrigger }: ConsentTriggerOptions): Promise<void> {
  return new Promise((resolve) => {
    if (isServer) return;
    watch(consent, (given) => {
      if (!given) return;
      if (postConsentTrigger === undefined) resolve();
      else if (postConsentTrigger === 'onNuxtReady') onAppReady(() => resolve(undefined));
      else void postConsentTrigger().then(() => resolve());
    }, { immediate: true });
  });
}
